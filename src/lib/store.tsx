import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session as AuthSession } from '@supabase/supabase-js'
import { supabase, OPENED_FROM_RECOVERY_LINK } from './supabase'
import { setTotal } from './plates'
import type { Bodyweight, Crew, DraftWorkout, Exercise, Goal, Profile, Routine, Workout } from './types'

/* ---------------- Offline outbox: finished workouts waiting to sync ---------------- */
const OUTBOX = 'ironpair.outbox'
type Payload = Record<string, unknown> & { id: string }
const readOutbox = (): Payload[] => JSON.parse(localStorage.getItem(OUTBOX) || '[]')
const writeOutbox = (x: Payload[]) => localStorage.setItem(OUTBOX, JSON.stringify(x))

export function draftToPayload(d: DraftWorkout, endedAt: string) {
  const sets: Record<string, unknown>[] = []
  d.exercises.forEach((ex, ei) => {
    let si = 0
    for (const s of ex.sets) {
      if (!s.done) continue
      const reps = parseInt(s.reps)
      if (!reps && reps !== 0) continue
      sets.push({
        exercise_id: ex.exercise_id, exercise_index: ei, set_index: si++, set_type: s.set_type,
        weight_kg: setTotal(ex, s), reps, rpe: s.rpe ? parseFloat(s.rpe) : null,
      })
    }
  })
  return {
    id: d.id, name: d.name.trim() || 'Workout', started_at: d.started_at, ended_at: endedAt,
    notes: d.notes || null, bodyweight_kg: d.bodyweight ? parseFloat(d.bodyweight) : null,
    routine_id: d.routine_id, sets,
  }
}

interface Store {
  session: AuthSession | null
  ready: boolean
  loading: boolean
  me: Profile | null
  profiles: Record<string, Profile>
  buddies: Profile[]
  /** The crew mate picked for head-to-head comparisons. */
  buddy: Profile | null
  setBuddyId: (id: string) => void
  /** True after opening a password-reset link: show the "set new password" screen. */
  recovering: boolean
  endRecovery: () => void
  crews: Crew[]
  exercises: Exercise[]
  exById: Record<string, Exercise>
  workouts: Workout[] // mine + buddies, newest first
  myWorkouts: Workout[]
  routines: Routine[]
  goals: Goal[]
  bodyweights: Bodyweight[]
  pending: number
  refresh: () => Promise<void>
  saveWorkout: (payload: ReturnType<typeof draftToPayload>) => Promise<'synced' | 'queued'>
  updateProfile: (patch: Partial<Profile>) => Promise<void>
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(false)
  const [profiles, setProfiles] = useState<Record<string, Profile>>({})
  const [crews, setCrews] = useState<Crew[]>([])
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [routines, setRoutines] = useState<Routine[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [bodyweights, setBodyweights] = useState<Bodyweight[]>([])
  const [pending, setPending] = useState(readOutbox().length)
  const [buddyId, setBuddyIdState] = useState<string | null>(localStorage.getItem('ironpair.buddy'))
  const [recovering, setRecovering] = useState(OPENED_FROM_RECOVERY_LINK)
  const userId = session?.user.id
  const setBuddyId = useCallback((id: string) => { localStorage.setItem('ironpair.buddy', id); setBuddyIdState(id) }, [])
  const endRecovery = useCallback(() => setRecovering(false), [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecovering(true); setSession(s) })
    return () => data.subscription.unsubscribe()
  }, [])

  const flushing = useRef(false)
  const flushOutbox = useCallback(async () => {
    if (flushing.current) return
    flushing.current = true
    try {
      let box = readOutbox()
      for (const p of [...box]) {
        const { error } = await supabase.rpc('save_workout', { payload: p })
        if (error) break
        box = box.filter((x) => x.id !== p.id)
        writeOutbox(box)
      }
      setPending(readOutbox().length)
    } finally { flushing.current = false }
  }, [])

  const refresh = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    await flushOutbox()
    const [p, cm, c, ex, w, r, g, bw] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('crew_members').select('crew_id,user_id'),
      supabase.from('crews').select('id,name,invite_code'),
      supabase.from('exercises').select('*').order('name'),
      supabase.from('workouts').select('*, workout_sets(*), workout_reactions(*)').order('started_at', { ascending: false }).limit(2000),
      supabase.from('routines').select('*').order('position'),
      supabase.from('goals').select('*').order('created_at'),
      supabase.from('bodyweights').select('*').order('measured_on'),
    ])
    if (p.data) setProfiles(Object.fromEntries((p.data as Profile[]).map((x) => [x.id, x])))
    if (cm.data) setMemberIds([...new Set((cm.data as { user_id: string }[]).map((x) => x.user_id))])
    if (c.data) setCrews(c.data as Crew[])
    if (ex.data) setExercises(ex.data as Exercise[])
    if (w.data) setWorkouts(w.data as Workout[])
    if (r.data) setRoutines(r.data as Routine[])
    if (g.data) setGoals(g.data as Goal[])
    if (bw.data) setBodyweights(bw.data as Bodyweight[])
    setLoading(false)
  }, [userId, flushOutbox])

  useEffect(() => { if (userId) refresh() }, [userId, refresh])

  // Refresh when the app comes back to the foreground or the network returns.
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', refresh)
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('online', refresh) }
  }, [refresh])

  const saveWorkout = useCallback<Store['saveWorkout']>(async (payload) => {
    const { error } = await supabase.rpc('save_workout', { payload })
    if (error) {
      writeOutbox([...readOutbox().filter((x) => x.id !== payload.id), payload])
      setPending(readOutbox().length)
      return 'queued'
    }
    // Tell the crew (push notification). Fire-and-forget.
    supabase.functions.invoke('notify-crew', { body: { workout_id: payload.id } }).catch(() => {})
    await refresh()
    return 'synced'
  }, [refresh])

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    if (!userId) return
    setProfiles((ps) => ({ ...ps, [userId]: { ...ps[userId], ...patch } }))
    const { error } = await supabase.from('profiles').update(patch).eq('id', userId)
    if (error) { alert(error.message); refresh() }
  }, [userId, refresh])

  const value = useMemo<Store>(() => {
    const me = userId ? profiles[userId] ?? null : null
    const buddies = memberIds.filter((id) => id !== userId && profiles[id]).map((id) => profiles[id])
    const buddy = buddies.find((b) => b.id === buddyId) ?? buddies[0] ?? null
    return {
      session, ready, loading, me, profiles, buddies, buddy, setBuddyId, recovering, endRecovery, crews, exercises,
      exById: Object.fromEntries(exercises.map((e) => [e.id, e])),
      workouts, myWorkouts: workouts.filter((w) => w.user_id === userId),
      routines, goals, bodyweights, pending, refresh, saveWorkout, updateProfile,
    }
  }, [session, ready, loading, profiles, memberIds, crews, exercises, workouts, routines, goals, bodyweights, pending, refresh, saveWorkout, updateProfile, userId, buddyId, setBuddyId, recovering, endRecovery])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside provider')
  return s
}

/* ---------------- Active workout (persisted so a refresh or app switch never loses sets) ---------------- */
const ACTIVE = 'ironpair.active'
const listeners = new Set<() => void>()
export const activeWorkout = {
  get(): DraftWorkout | null { return JSON.parse(localStorage.getItem(ACTIVE) || 'null') },
  set(d: DraftWorkout | null) {
    if (d) localStorage.setItem(ACTIVE, JSON.stringify(d)); else localStorage.removeItem(ACTIVE)
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
}

export function useActiveWorkout(): [DraftWorkout | null, (d: DraftWorkout | null) => void] {
  const [d, setD] = useState(activeWorkout.get)
  useEffect(() => activeWorkout.subscribe(() => setD(activeWorkout.get())), [])
  return [d, activeWorkout.set]
}
