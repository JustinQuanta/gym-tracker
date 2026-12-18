import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Clock, Trophy, Pencil, Trash2, Share2, Copy, CloudOff, Repeat } from 'lucide-react'
import { useStore, activeWorkout } from '../lib/store'
import { Avatar, Button, Card, Pill, Screen } from '../components/ui'
import { durationMin, prsInWorkout, workoutVolume } from '../lib/stats'
import { e1rm } from '../lib/strength'
import { fmt } from '../lib/progression'
import { supabase } from '../lib/supabase'
import { workoutToDraft, newDraft } from '../lib/workout'
import { relDay, tonnes, cx } from '../lib/util'

export default function WorkoutDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { workouts, profiles, me, exById, refresh, routines } = useStore()
  const nav = useNavigate()
  const w = workouts.find((x) => x.id === id)
  const queued = params.get('queued')
  const [optimistic, setOptimistic] = useState<boolean | null>(null)

  if (!w) {
    return (
      <Screen title="Workout" back="/history" large={false}>
        <div className="mt-20 text-center text-muted">{queued ? <><CloudOff className="mx-auto mb-2" />Saved on this phone. It will sync when you're back online.</> : 'Loading…'}</div>
      </Screen>
    )
  }

  const mine = w.user_id === me!.id
  const owner = profiles[w.user_id]
  const prs = prsInWorkout(w, workouts)
  const prSetIds = new Set(prs.map((p) => p.set.id))
  const myCount = workouts.filter((x) => x.user_id === w.user_id && x.started_at <= w.started_at).length
  const celebrate = params.get('done') && mine

  const blocks = new Map<number, typeof w.workout_sets>()
  for (const s of [...w.workout_sets].sort((a, b) => a.exercise_index - b.exercise_index || a.set_index - b.set_index)) {
    if (!blocks.has(s.exercise_index)) blocks.set(s.exercise_index, [])
    blocks.get(s.exercise_index)!.push(s)
  }

  const serverReacted = w.workout_reactions.some((r) => r.user_id === me!.id)
  const reacted = optimistic ?? serverReacted
  const reactCount = w.workout_reactions.length + (reacted === serverReacted ? 0 : reacted ? 1 : -1)
  const react = async () => {
    setOptimistic(!reacted)
    if (reacted) await supabase.from('workout_reactions').delete().eq('workout_id', w.id).eq('user_id', me!.id)
    else await supabase.from('workout_reactions').insert({ workout_id: w.id, emoji: '💪' })
    await refresh(); setOptimistic(null)
  }

  const del = async () => {
    if (!confirm('Delete this workout permanently?')) return
    await supabase.from('workouts').delete().eq('id', w.id)
    await refresh(); nav('/history', { replace: true })
  }

  const edit = () => {
    if (activeWorkout.get() && !confirm('You have a workout in progress. Replace it with this one to edit?')) return
    activeWorkout.set(workoutToDraft(w, exById, me)); nav('/workout')
  }

  const repeat = () => {
    if (activeWorkout.get()) return nav('/workout')
    const routine = w.routine_id ? routines.find((r) => r.id === w.routine_id) : undefined
    const items = routine?.items ?? [...blocks.values()].map((sets) => ({ exercise_id: sets[0].exercise_id, sets: sets.filter((s) => s.set_type !== 'warmup').length }))
    const d = newDraft({ routine: { id: routine?.id ?? '', user_id: me!.id, name: w.name, notes: null, items, position: 0 }, exById, workouts, me: me! })
    activeWorkout.set({ ...d, routine_id: routine?.id ?? null })
    nav('/workout')
  }

  const saveRoutine = async () => {
    const items = [...blocks.values()].map((sets) => ({ exercise_id: sets[0].exercise_id, sets: sets.filter((s) => s.set_type !== 'warmup').length || 1 }))
    await supabase.from('routines').insert({ name: w.name, items, position: routines.length })
    await refresh(); alert('Saved as a template. Find it under Templates.')
  }

  const share = async () => {
    const lines = [`${owner?.display_name}: ${w.name} (${relDay(w.started_at)})`, `${durationMin(w)} min · ${tonnes(workoutVolume(w))} · ${w.workout_sets.length} sets`]
    for (const sets of blocks.values()) {
      const ws = sets.filter((s) => s.set_type !== 'warmup')
      lines.push(`${exById[sets[0].exercise_id]?.name}: ${ws.map((s) => `${fmt(Number(s.weight_kg))}×${s.reps}`).join(', ')}`)
    }
    if (prs.length) lines.push(`🏆 ${prs.length} PR${prs.length > 1 ? 's' : ''}`)
    const text = lines.join('\n')
    if (navigator.share) navigator.share({ text }).catch(() => {}); else { await navigator.clipboard.writeText(text); alert('Copied') }
  }

  return (
    <Screen title={w.name} back="/history" large={false} right={<button onClick={share} className="text-accent" aria-label="Share"><Share2 size={20} /></button>}>
      {celebrate && (
        <div className="animate-pop mb-4 rounded-[24px] bg-gradient-to-br from-accent to-[#7ee08a] p-5 text-accent-ink">
          <div className="text-[13px] font-semibold opacity-70">Workout #{myCount} complete</div>
          <div className="mt-1 text-[26px] font-bold leading-tight">{prs.length ? `${prs.length} new PR${prs.length > 1 ? 's' : ''}! 🏆` : 'Nice work! 💪'}</div>
          <div className="mt-1 text-[14px] opacity-80">{prs.length ? 'You just got stronger. Your next targets have been updated.' : 'Consistency is what builds strength. Your next targets are ready.'}</div>
          {queued && <div className="mt-2 text-[13px] font-semibold">Saved offline. It'll sync automatically.</div>}
        </div>
      )}

      <div className="flex items-center gap-3">
        <Avatar name={owner?.display_name ?? '?'} color={owner?.color ?? '#888'} />
        <div className="flex-1">
          <div className="font-semibold">{mine ? 'You' : owner?.display_name}</div>
          <div className="text-[13px] text-muted">{new Date(w.started_at).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</div>
        </div>
        {!mine && (
          <button onClick={react} className={cx('press rounded-full px-3 py-1.5 text-[14px] font-semibold', reacted ? 'bg-accent text-accent-ink' : 'bg-surface-2')}>💪 {reactCount || ''}</button>
        )}
        {mine && w.workout_reactions.length > 0 && <Pill>💪 {w.workout_reactions.map((r) => profiles[r.user_id]?.display_name.split(' ')[0]).join(', ')}</Pill>}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <Card className="py-3"><div className="num flex items-center justify-center gap-1 text-[18px] font-bold"><Clock size={15} />{durationMin(w)}m</div><div className="text-[12px] text-muted">Duration</div></Card>
        <Card className="py-3"><div className="num text-[18px] font-bold">{tonnes(workoutVolume(w))}</div><div className="text-[12px] text-muted">Volume</div></Card>
        <Card className="py-3"><div className="num text-[18px] font-bold">{prs.length}</div><div className="text-[12px] text-muted">PRs</div></Card>
      </div>

      {w.notes && <Card className="mt-3 text-[14px] text-ink/80">“{w.notes}”</Card>}

      {[...blocks.values()].map((sets) => {
        const ex = exById[sets[0].exercise_id]
        let n = 0
        return (
          <Card key={sets[0].id} className="mt-3" onClick={() => nav(`/progress/${sets[0].exercise_id}`)}>
            <div className="mb-2 font-semibold text-accent">{ex?.name}</div>
            <div className="grid grid-cols-[32px_1fr_auto] gap-y-1.5 text-[15px]">
              {sets.map((s) => (
                <div key={s.id} className="contents">
                  <div className={cx('font-bold', s.set_type === 'warmup' ? 'text-gold' : s.set_type === 'drop' ? 'text-buddy' : s.set_type === 'failure' ? 'text-danger' : 'text-muted')}>
                    {s.set_type === 'normal' ? ++n : s.set_type[0].toUpperCase()}
                  </div>
                  <div className="num">{fmt(Number(s.weight_kg))} kg × {s.reps}{s.rpe ? <span className="text-muted"> @{s.rpe}</span> : null}</div>
                  <div className="num flex items-center gap-1.5 text-[13px] text-muted">
                    {prSetIds.has(s.id) && <Trophy size={14} className="text-gold" />}
                    {s.set_type !== 'warmup' && Number(s.weight_kg) > 0 && `${Math.round(e1rm(Number(s.weight_kg), s.reps))} e1RM`}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )
      })}

      <div className="mt-6 grid grid-cols-2 gap-2">
        {mine ? (
          <>
            <Button variant="secondary" onClick={edit}><Pencil size={16} />Edit</Button>
            <Button variant="secondary" onClick={repeat}><Repeat size={16} />Repeat</Button>
            <Button variant="secondary" onClick={saveRoutine}><Copy size={16} />Save as template</Button>
            <Button variant="danger" onClick={del}><Trash2 size={16} />Delete</Button>
          </>
        ) : (
          <Button variant="secondary" className="col-span-2" onClick={saveRoutine}><Copy size={16} />Copy as my template</Button>
        )}
      </div>
    </Screen>
  )
}
