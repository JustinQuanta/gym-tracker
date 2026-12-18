import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { Check, MoreHorizontal, Plus, Sparkles, Trophy, Trash2, Calculator, Flame, Timer, ChevronDown, ArrowUp, ArrowDown, Info, AlarmClock } from 'lucide-react'
import { useStore, useActiveWorkout, draftToPayload } from '../lib/store'
import { Button, Field, Input, Sheet } from '../components/ui'
import ExercisePicker from '../components/ExercisePicker'
import { BarDiagram, PlateCalculator, RestTimerBar, RestTimerSheet, restTimer, primeAudio } from '../components/Tools'
import { draftExercise, blankSet, restGaps, averageRest, nextSet } from '../lib/workout'
import { exerciseHistory, previousSets } from '../lib/stats'
import { recommend, settingsFor, warmupSets, lightWarmupSets, WARMUP_EQUIPMENT, platesPerSide, fmt, perDumbbell, PER_DUMBBELL_HINT } from '../lib/progression'
import { e1rm } from '../lib/strength'
import { barKg, entryLabel, entryText, setTotal } from '../lib/plates'
import { clock, cx, haptic, tonnes } from '../lib/util'
import type { DraftExercise, DraftWorkout, SetType } from '../lib/types'

const TYPE_LABEL: Record<SetType, string> = { warmup: 'W', normal: '', drop: 'D', failure: 'F' }
const TYPE_COLOR: Record<SetType, string> = { warmup: 'text-gold', normal: 'text-ink', drop: 'text-buddy', failure: 'text-danger' }

export default function ActiveWorkout() {
  const [draft, setDraft] = useActiveWorkout()
  const { me, exById, myWorkouts, workouts, saveWorkout } = useStore()
  const nav = useNavigate()
  const [picker, setPicker] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [timerSheet, setTimerSheet] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i) }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t) }, [toast])

  // Keep the screen on during a live workout so the rest timer keeps running and can beep.
  const live = !!draft && !draft.editing
  useEffect(() => {
    if (!live || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const acquire = async () => { try { if (document.visibilityState === 'visible' && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null }) } } catch { /* denied or unsupported */ } }
    const onVis = () => { if (!gone) acquire() }
    acquire()
    document.addEventListener('visibilitychange', onVis)
    return () => { gone = true; document.removeEventListener('visibilitychange', onVis); lock?.release().catch(() => {}) }
  }, [live])

  const history = useMemo(() => myWorkouts.filter((w) => w.id !== draft?.id), [myWorkouts, draft?.id])
  const leaving = useRef(false) // set when we finish/discard, so clearing the draft doesn't bounce us home

  if (!draft) return leaving.current ? null : <Navigate to="/" replace />
  const mut = (fn: (d: DraftWorkout) => void) => { const d = structuredClone(draft); fn(d); setDraft(d) }

  const addExercises = (ids: string[]) => mut((d) => { for (const id of ids) if (exById[id]) d.exercises.push(draftExercise(exById[id], history, me!)) })

  const doneSets = draft.exercises.flatMap((e) => e.sets.filter((s) => s.done))
  const volume = draft.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done && s.set_type !== 'warmup').reduce((b, s) => b + setTotal(e, s) * (parseInt(s.reps) || 0), 0), 0)
  const elapsed = (Date.now() - +new Date(draft.started_at)) / 1000
  const gaps = restGaps(draft)

  const onSetDone = (ei: number, si: number) => {
    primeAudio()
    const ex = draft.exercises[ei]
    const s = ex.sets[si]
    const willBeDone = !s.done
    const d = structuredClone(draft)
    const set = d.exercises[ei].sets[si]
    set.done = willBeDone
    if (willBeDone) { set.doneAt = Date.now(); if (!set.reps) set.reps = '0' } else delete set.doneAt
    setDraft(d)
    if (!willBeDone) return
    haptic(15)
    const exercise = exById[ex.exercise_id]
    if (restTimer.auto) {
      const rest = settingsFor(exercise, me!.exercise_prefs?.[exercise.id]).rest_sec
      const n = nextSet(d, ei, si)
      let next: string | undefined
      if (n) {
        const nx = d.exercises[n.ei], ns = nx.sets[n.si]
        const working = nx.sets.filter((x) => x.set_type !== 'warmup')
        const which = ns.set_type === 'warmup' ? 'warm-up' : `set ${working.indexOf(ns) + 1} of ${working.length}`
        const load = ns.weight || ns.reps ? ` · ${entryLabel(nx, ns)} × ${ns.reps || '?'}` : ''
        next = `${exById[nx.exercise_id]?.name.replace(/ \(.*\)/, '') ?? 'Next'} · ${which}${load}`
      }
      if (rest > 0) restTimer.start(rest, { exerciseId: exercise.id, base: rest, next })
    }
    // PR check against all previous sessions and earlier sets today
    if (s.set_type !== 'warmup') {
      const val = e1rm(setTotal(ex, s), parseInt(s.reps) || 0)
      const prevBest = Math.max(0, ...exerciseHistory(history, ex.exercise_id).map((h) => h.bestE1rm))
      const todayBest = Math.max(0, ...ex.sets.filter((x, i) => i !== si && x.done && x.set_type !== 'warmup').map((x) => e1rm(setTotal(ex, x), parseInt(x.reps) || 0)))
      if (prevBest > 0 && val > prevBest + 0.01 && val > todayBest + 0.01) {
        setToast(`New PR! ${exercise.name.replace(/ \(.*\)/, '')} — est. 1RM ${fmt(Math.round(val * 10) / 10)} kg`)
        haptic(200)
      }
    }
  }

  const finish = async () => {
    const endedAt = draft.editing && draft.ended_at ? draft.ended_at : new Date().toISOString()
    const payload = draftToPayload(draft, endedAt)
    const res = await saveWorkout(payload)
    restTimer.stop()
    const q = [!draft.editing && 'done=1', res === 'queued' && 'queued=1'].filter(Boolean).join('&')
    leaving.current = true
    nav(`/history/${draft.id}${q ? `?${q}` : ''}`, { replace: true })
    setDraft(null)
  }

  const restartClock = () => {
    const sets = doneSets.length
    const msg = sets
      ? `Restart the workout clock from now? Your ${sets} logged set${sets > 1 ? 's' : ''} stay. Only the duration changes.`
      : 'Restart the workout clock from now? Use this if you started the workout before you were ready.'
    if (confirm(msg)) mut((d) => { d.started_at = new Date().toISOString() })
  }

  const discard = () => {
    if (!confirm(draft.editing ? 'Discard your changes?' : 'Discard this workout? Logged sets will be lost.')) return
    restTimer.stop(); leaving.current = true; nav(draft.editing ? `/history/${draft.id}` : '/', { replace: true }); setDraft(null)
  }

  return (
    <div className="min-h-full pb-48">
      <header className="pt-safe sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur-xl">
        <div className="flex h-12 items-center gap-3 px-4">
          <button onClick={discard} className="text-[15px] text-danger">{draft.editing ? 'Cancel' : 'Discard'}</button>
          <div className="flex-1 text-center">
            {!draft.editing && (
              <button onClick={restartClock} aria-label="Workout clock: tap to restart from now" className="num inline-flex items-center justify-center gap-1.5 text-[15px] font-semibold"><Timer size={15} className="text-accent" />{clock(elapsed)}</button>
            )}
          </div>
          {!draft.editing && <button onClick={() => setTimerSheet(true)} aria-label="Rest timer" className="press rounded-full bg-surface-2 p-2 text-accent"><AlarmClock size={18} /></button>}
          <Button size="sm" onClick={() => setFinishing(true)} disabled={!doneSets.length}>{draft.editing ? 'Save' : 'Finish'}</Button>
        </div>
      </header>

      <div className="px-4 pt-3">
        <input value={draft.name} onChange={(e) => mut((d) => { d.name = e.target.value })} className="w-full bg-transparent text-[26px] font-bold outline-none" />
        <div className="num mt-1 flex gap-4 text-[13px] text-muted">
          <span>{doneSets.length} sets</span><span>{tonnes(volume)} volume</span>
        </div>

        {draft.exercises.length === 0 && (
          <div className="mt-10 text-center text-[15px] text-muted">Add your first exercise to get going.</div>
        )}

        {draft.exercises.map((ex, ei) => (
          <ExerciseBlock key={ex.key} ex={ex} ei={ei} draft={draft} mut={mut} onSetDone={onSetDone} history={history} allWorkouts={workouts} gaps={gaps} />
        ))}

        <Button variant="secondary" block size="lg" className="mt-6" onClick={() => setPicker(true)}><Plus size={20} />Add exercise</Button>
      </div>

      <ExercisePicker open={picker} onClose={() => setPicker(false)} onPick={addExercises} />
      <RestTimerBar />
      <RestTimerSheet open={timerSheet} onClose={() => setTimerSheet(false)} />
      {toast && (
        <div className="animate-pop fixed inset-x-4 top-[calc(max(env(safe-area-inset-top),12px)+56px)] z-50 flex items-center gap-3 rounded-2xl bg-gold px-4 py-3 font-semibold text-accent-ink shadow-2xl">
          <Trophy size={22} />{toast}
        </div>
      )}
      <FinishSheet open={finishing} onClose={() => setFinishing(false)} draft={draft} mut={mut} onSave={finish} volume={volume} elapsed={elapsed} />
    </div>
  )
}

function ExerciseBlock({ ex, ei, draft, mut, onSetDone, history, allWorkouts, gaps }: {
  ex: DraftExercise; ei: number; draft: DraftWorkout; mut: (fn: (d: DraftWorkout) => void) => void
  onSetDone: (ei: number, si: number) => void; history: ReturnType<typeof useStore>['myWorkouts']; allWorkouts: ReturnType<typeof useStore>['workouts']; gaps: Record<string, number>
}) {
  const { exById, me, buddies } = useStore()
  const exercise = exById[ex.exercise_id]
  const [menu, setMenu] = useState(false)
  const [plates, setPlates] = useState<number | null>(null)
  const [setMenuIdx, setSetMenuIdx] = useState<number | null>(null)
  const [showWhy, setShowWhy] = useState(false)
  const settings = settingsFor(exercise, me!.exercise_prefs?.[exercise.id])
  const hist = useMemo(() => exerciseHistory(history, ex.exercise_id), [history, ex.exercise_id])
  const rec = useMemo(() => recommend(hist, settings), [hist, settings])
  const prev = useMemo(() => previousSets(history, ex.exercise_id).filter((s) => s.set_type !== 'warmup'), [history, ex.exercise_id])
  // Each crew mate's most recent top set on this lift (great for big-3 days together)
  const buddyTops = useMemo(() => buddies.flatMap((b) => {
    const h = exerciseHistory(allWorkouts.filter((w) => w.user_id === b.id), ex.exercise_id)[0]
    if (!h) return []
    const top = h.sets.reduce((a, s) => (Number(s.weight_kg) > Number(a.weight_kg) ? s : a), h.sets[0])
    return [{ id: b.id, name: b.display_name.split(' ')[0], color: b.color, text: `${fmt(Number(top.weight_kg))}${ex.bar != null ? ' kg' : ''}×${top.reps}` }]
  }), [buddies, allWorkouts, ex.exercise_id])
  if (!exercise) return null
  let workingIdx = 0

  const bar = ex.bar
  // Live "what to load" preview for the next set of a barbell exercise
  const loadBar = exercise.equipment === 'barbell' ? bar ?? barKg(exercise, me!.exercise_prefs?.[exercise.id]) : null
  const cur = ex.sets.find((s) => !s.done)
  const curTotal = cur && (cur.weight !== '' || bar != null) ? setTotal(ex, cur) : 0
  const curLabel = !cur ? '' : cur.set_type === 'warmup' ? 'Warm-up' : `Set ${ex.sets.filter((s) => s.set_type !== 'warmup').indexOf(cur) + 1}`
  const load = loadBar != null && cur && curTotal >= loadBar ? platesPerSide(curTotal, loadBar) : null
  const topWeight = Math.max(0, ...ex.sets.filter((s) => s.set_type !== 'warmup' && s.weight !== '').map((s) => setTotal(ex, s)))

  return (
    <div className="mt-6">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[17px] font-bold text-accent">{exercise.name}</div>
          {perDumbbell(exercise) && <div className="truncate text-[12px] text-dim">{PER_DUMBBELL_HINT}</div>}
          {bar != null && <div className="truncate text-[12px] text-dim">Plates on one side · {fmt(bar)} kg bar added</div>}
        </div>
        <button onClick={() => setMenu(true)} className="press rounded-full bg-surface-2 p-1.5 text-muted" aria-label="Exercise options"><MoreHorizontal size={18} /></button>
      </div>
      {buddyTops.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {buddyTops.map((t) => <span key={t.id} className="num rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: `${t.color}22`, color: t.color }}>{t.name}: {t.text}</span>)}
        </div>
      )}

      {/* Smart target */}
      <button onClick={() => setShowWhy((v) => !v)} className="mt-2 w-full rounded-2xl bg-accent/10 px-3 py-2.5 text-left">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-accent">
          <Sparkles size={14} /><span className="flex-1">{rec.headline}{bar != null && rec.weight != null && rec.weight > bar ? ` (${entryText(rec.weight, bar)}/side)` : ''}</span>
          <ChevronDown size={16} className={cx('transition', showWhy && 'rotate-180')} />
        </div>
        {showWhy && <div className="mt-1.5 text-[13px] leading-snug text-ink/80">{rec.reason}{rec.note && <div className="mt-1 text-gold">{rec.note}</div>}<div className="mt-1 text-dim">Rep range {settings.rep_min}–{settings.rep_max} · +{fmt(settings.increment_kg)} kg steps · {settings.rest_sec}s rest</div></div>}
      </button>

      {/* Set table */}
      <div className="mt-2 grid grid-cols-[36px_1fr_72px_64px_44px] items-center gap-x-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-dim">
        <div className="text-center">Set</div><div>Previous</div><div className="text-center">{bar != null ? 'kg/side' : perDumbbell(exercise) ? 'kg each' : 'kg'}</div><div className="text-center">Reps</div><div />
      </div>
      {ex.sets.map((s, si) => {
        const label = s.set_type === 'normal' ? String(++workingIdx) : TYPE_LABEL[s.set_type]
        const p = s.set_type !== 'warmup' ? prev[workingIdx - 1] : undefined
        const gap = s.done ? gaps[s.key] : undefined
        return (
          <div key={s.key}>
          {gap !== undefined && (
            <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-dim" aria-label={`Rested ${clock(gap)}`}>
              <div className="h-px flex-1 bg-line" /><span className="num flex items-center gap-1"><Timer size={11} />rested {clock(gap)}</span><div className="h-px flex-1 bg-line" />
            </div>
          )}
          <div className={cx('mt-1 grid grid-cols-[36px_1fr_72px_64px_44px] items-center gap-x-2 rounded-xl px-1 py-1 transition-colors', s.done && 'bg-ok/10')}>
            <button onClick={() => setSetMenuIdx(si)} className={cx('h-9 rounded-lg bg-surface-2 text-[14px] font-bold', TYPE_COLOR[s.set_type])}>{label}</button>
            <button className="num truncate text-left text-[14px] text-muted"
              onClick={() => p && mut((d) => { d.exercises[ei].sets[si].weight = entryText(Number(p.weight_kg), bar); d.exercises[ei].sets[si].reps = String(p.reps) })}>
              {p ? `${entryText(Number(p.weight_kg), bar)} × ${p.reps}${p.rpe ? ` @${p.rpe}` : ''}` : '—'}
            </button>
            <input type="number" inputMode="decimal" value={s.weight} placeholder="0" onFocus={(e) => e.target.select()}
              onChange={(e) => mut((d) => { d.exercises[ei].sets[si].weight = e.target.value })}
              className="num h-9 w-full rounded-lg bg-surface-2 text-center text-[16px] font-semibold outline-none focus:ring-2 focus:ring-accent/60" />
            <input type="number" inputMode="numeric" value={s.reps} placeholder="0" onFocus={(e) => e.target.select()}
              onChange={(e) => mut((d) => { d.exercises[ei].sets[si].reps = e.target.value })}
              className="num h-9 w-full rounded-lg bg-surface-2 text-center text-[16px] font-semibold outline-none focus:ring-2 focus:ring-accent/60" />
            <button aria-label="Complete set" onClick={() => onSetDone(ei, si)}
              className={cx('press flex h-9 items-center justify-center rounded-lg', s.done ? 'bg-ok text-accent-ink' : 'bg-surface-2 text-dim')}>
              <Check size={20} strokeWidth={3} />
            </button>
          </div>
          </div>
        )
      })}
      {load && (
        <button onClick={() => setPlates(curTotal)} aria-label={`Plates for ${curLabel}: ${load.plates.length ? load.plates.join(' + ') : 'empty bar'} each side`}
          className="press mt-2 flex w-full items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-left">
          <div className="flex h-14 w-28 shrink-0 items-center justify-center overflow-hidden"><BarDiagram plates={load.plates} scale={0.34} /></div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-dim">{curLabel} · each side</div>
            <div className="num truncate text-[16px] font-bold">{load.plates.length ? load.plates.join(' + ') : 'Empty bar'}</div>
            <div className="num text-[12px] text-muted">{fmt(curTotal)} kg total · {fmt(loadBar!)} kg bar{load.remainder > 0 && <span className="text-gold"> · {fmt(load.remainder)} kg can't be loaded</span>}</div>
          </div>
        </button>
      )}
      <button onClick={() => mut((d) => { const sets = d.exercises[ei].sets; const last = [...sets].reverse().find((x) => x.set_type !== 'warmup') ?? sets[sets.length - 1]; sets.push(blankSet(last?.weight ?? '', last?.reps ?? '')) })}
        className="press mt-2 h-9 w-full rounded-xl bg-surface text-[14px] font-semibold text-muted">+ Add set</button>

      {/* Exercise menu */}
      <Sheet open={menu} onClose={() => setMenu(false)} title={exercise.name}>
        <div className="space-y-2">
          {WARMUP_EQUIPMENT.includes(exercise.equipment) && (
            <MenuItem icon={<Flame size={18} />} label="Add warm-up sets" sub={topWeight ? `Ramp up to ${fmt(topWeight)} kg${bar != null ? ' total' : ''}` : 'Enter a working weight first'} disabled={!topWeight}
              onClick={() => { mut((d) => { const e = d.exercises[ei]; e.sets = [...(exercise.equipment === 'barbell' ? warmupSets(topWeight, bar ?? 20) : lightWarmupSets(topWeight, settings.increment_kg)).map((w) => blankSet(entryText(w.weight, bar), String(w.reps), 'warmup')), ...e.sets.filter((x) => x.set_type !== 'warmup')] }); setMenu(false) }} />
          )}
          {exercise.equipment === 'barbell' && <MenuItem icon={<Calculator size={18} />} label="Plate calculator" onClick={() => { setPlates(topWeight); setMenu(false) }} />}
          <MenuItem icon={<Info size={18} />} label="History & charts" onClick={() => { window.location.hash = `#/progress/${exercise.id}` }} />
          <MenuItem icon={<ArrowUp size={18} />} label="Move up" disabled={ei === 0} onClick={() => { mut((d) => { const [x] = d.exercises.splice(ei, 1); d.exercises.splice(ei - 1, 0, x) }); setMenu(false) }} />
          <MenuItem icon={<ArrowDown size={18} />} label="Move down" disabled={ei === draft.exercises.length - 1} onClick={() => { mut((d) => { const [x] = d.exercises.splice(ei, 1); d.exercises.splice(ei + 1, 0, x) }); setMenu(false) }} />
          <MenuItem icon={<Trash2 size={18} />} label="Remove exercise" danger onClick={() => { mut((d) => { d.exercises.splice(ei, 1) }); setMenu(false) }} />
        </div>
      </Sheet>

      {/* Set menu */}
      <Sheet open={setMenuIdx !== null} onClose={() => setSetMenuIdx(null)} title="Set options">
        {setMenuIdx !== null && ex.sets[setMenuIdx] && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2">
              {(['warmup', 'normal', 'drop', 'failure'] as SetType[]).map((t) => (
                <button key={t} onClick={() => mut((d) => { d.exercises[ei].sets[setMenuIdx].set_type = t })}
                  className={cx('press rounded-xl py-3 text-[13px] font-semibold capitalize', ex.sets[setMenuIdx].set_type === t ? 'bg-accent text-accent-ink' : 'bg-surface-2')}>
                  {t === 'normal' ? 'Working' : t === 'warmup' ? 'Warm-up' : t}
                </button>
              ))}
            </div>
            <Field label="RPE: how hard was it? (optional)" hint="10 = max effort, 9 = 1 rep left, 8 = 2 reps left. Improves your smart targets.">
              <div className="grid grid-cols-6 gap-1.5">
                {['', '6', '7', '8', '9', '10'].map((r) => (
                  <button key={r} onClick={() => mut((d) => { d.exercises[ei].sets[setMenuIdx].rpe = r })}
                    className={cx('press h-10 rounded-xl text-[14px] font-semibold', ex.sets[setMenuIdx].rpe === r ? 'bg-accent text-accent-ink' : 'bg-surface-2')}>{r || '–'}</button>
                ))}
              </div>
            </Field>
            <Button variant="danger" block onClick={() => { mut((d) => { d.exercises[ei].sets.splice(setMenuIdx, 1) }); setSetMenuIdx(null) }}><Trash2 size={16} />Delete set</Button>
          </div>
        )}
      </Sheet>
      <PlateCalculator open={plates !== null} onClose={() => setPlates(null)} initial={plates ?? 0} initialBar={loadBar ?? 20} />
    </div>
  )
}

function MenuItem({ icon, label, sub, onClick, danger, disabled }: { icon: React.ReactNode; label: string; sub?: string; onClick: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} className={cx('press flex w-full items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3.5 text-left disabled:opacity-40', danger && 'text-danger')}>
      {icon}<div className="flex-1"><div className="font-medium">{label}</div>{sub && <div className="text-[12px] text-muted">{sub}</div>}</div>
    </button>
  )
}

function FinishSheet({ open, onClose, draft, mut, onSave, volume, elapsed }: { open: boolean; onClose: () => void; draft: DraftWorkout; mut: (fn: (d: DraftWorkout) => void) => void; onSave: () => Promise<void>; volume: number; elapsed: number }) {
  const [busy, setBusy] = useState(false)
  const done = draft.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0)
  const undone = draft.exercises.reduce((a, e) => a + e.sets.filter((s) => !s.done).length, 0)
  const avgRest = draft.editing ? null : averageRest(draft)
  return (
    <Sheet open={open} onClose={onClose} title={draft.editing ? 'Save changes' : 'Finish workout'}>
      <div className="grid grid-cols-2 gap-2 text-center">
        {!draft.editing && <Stat label="Duration" value={clock(elapsed)} />}
        <Stat label="Sets" value={String(done)} />
        <Stat label="Volume" value={tonnes(volume)} />
        {avgRest !== null && <Stat label="Avg rest" value={clock(avgRest)} />}
      </div>
      {undone > 0 && <div className="mt-3 rounded-2xl bg-gold/10 px-4 py-3 text-[13px] text-gold">{undone} set{undone > 1 ? 's' : ''} not ticked will be left out. Tick them first if you did them.</div>}
      <div className="mt-4 space-y-4">
        <Field label="Bodyweight today (kg)" hint="Keeps your strength standards accurate."><Input type="number" inputMode="decimal" value={draft.bodyweight} onChange={(e) => mut((d) => { d.bodyweight = e.target.value })} /></Field>
        <Field label="Notes"><textarea value={draft.notes} onChange={(e) => mut((d) => { d.notes = e.target.value })} rows={3} placeholder="How did it feel?" className="w-full rounded-2xl bg-surface-2 p-4 text-[16px] outline-none" /></Field>
        <Button size="lg" block disabled={busy || !done} onClick={async () => { setBusy(true); await onSave(); setBusy(false) }}>{busy ? 'Saving…' : draft.editing ? 'Save changes' : 'Save workout'}</Button>
      </div>
    </Sheet>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl bg-surface-2 py-3"><div className="num text-[20px] font-bold">{value}</div><div className="text-[12px] text-muted">{label}</div></div>
}
