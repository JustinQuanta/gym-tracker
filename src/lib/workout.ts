import type { DraftExercise, DraftSet, DraftWorkout, Exercise, Profile, Routine, Workout } from './types'
import { exerciseHistory } from './stats'
import { recommend, settingsFor } from './progression'
import { uid } from './util'
import { entryText, plateBar } from './plates'

export function blankSet(weight = '', reps = '', set_type: DraftSet['set_type'] = 'normal'): DraftSet {
  return { key: uid(), set_type, weight, reps, rpe: '', done: false }
}

/** New exercise block, pre-filled with the recommended target so logging is one tap per set. */
export function draftExercise(ex: Exercise, workouts: Workout[], me: Profile, setsCount?: number): DraftExercise {
  const hist = exerciseHistory(workouts.filter((w) => w.user_id === me.id), ex.id)
  const rec = recommend(hist, settingsFor(ex, me.exercise_prefs?.[ex.id]))
  const n = setsCount ?? rec.sets ?? 3
  const bar = plateBar(ex, me)
  const w = rec.weight != null ? entryText(rec.weight, bar) : ''
  return { key: uid(), exercise_id: ex.id, bar, sets: Array.from({ length: Math.max(1, n) }, () => blankSet(w, String(rec.reps))) }
}

export function newDraft(opts: { name?: string; routine?: Routine; exById: Record<string, Exercise>; workouts: Workout[]; me: Profile }): DraftWorkout {
  const { routine, exById, workouts, me } = opts
  const hour = new Date().getHours()
  const fallback = hour < 11 ? 'Morning Workout' : hour < 17 ? 'Afternoon Workout' : 'Evening Workout'
  return {
    id: uid(),
    name: routine?.name ?? opts.name ?? fallback,
    started_at: new Date().toISOString(),
    routine_id: routine?.id ?? null,
    notes: '',
    bodyweight: me.bodyweight_kg ? String(me.bodyweight_kg) : '',
    exercises: (routine?.items ?? [])
      .filter((it) => exById[it.exercise_id])
      .map((it) => draftExercise(exById[it.exercise_id], workouts, me, it.sets)),
  }
}

/** Turn a saved workout back into an editable draft. */
export function workoutToDraft(w: Workout, exById: Record<string, Exercise> = {}, me?: Profile | null): DraftWorkout {
  const byEx = new Map<number, DraftExercise>()
  for (const s of [...w.workout_sets].sort((a, b) => a.exercise_index - b.exercise_index || a.set_index - b.set_index)) {
    if (!byEx.has(s.exercise_index)) byEx.set(s.exercise_index, { key: uid(), exercise_id: s.exercise_id, bar: plateBar(exById[s.exercise_id], me), sets: [] })
    const dex = byEx.get(s.exercise_index)!
    dex.sets.push({ key: uid(), set_type: s.set_type, weight: entryText(Number(s.weight_kg), dex.bar), reps: String(s.reps), rpe: s.rpe ? String(s.rpe) : '', done: true })
  }
  return {
    id: w.id, name: w.name, started_at: w.started_at, ended_at: w.ended_at, routine_id: w.routine_id,
    notes: w.notes ?? '', bodyweight: w.bodyweight_kg ? String(w.bodyweight_kg) : '', exercises: [...byEx.values()], editing: true,
  }
}

export const ROUTINE_TEMPLATES: { name: string; items: { name: string; sets: number }[] }[] = [
  { name: 'Big 3 Day', items: [{ name: 'Squat (Barbell)', sets: 3 }, { name: 'Bench Press (Barbell)', sets: 3 }, { name: 'Deadlift (Barbell)', sets: 2 }] },
  { name: 'Upper Body', items: [{ name: 'Bench Press (Barbell)', sets: 3 }, { name: 'Bent Over Row (Barbell)', sets: 3 }, { name: 'Overhead Press (Barbell)', sets: 3 }, { name: 'Lat Pulldown', sets: 3 }, { name: 'Lateral Raise', sets: 3 }, { name: 'Triceps Pushdown', sets: 3 }, { name: 'Dumbbell Curl', sets: 3 }] },
  { name: 'Lower Body', items: [{ name: 'Squat (Barbell)', sets: 3 }, { name: 'Romanian Deadlift (Barbell)', sets: 3 }, { name: 'Leg Press', sets: 3 }, { name: 'Lying Leg Curl', sets: 3 }, { name: 'Standing Calf Raise', sets: 3 }] },
]

/** Gaps longer than this aren't rest (phone down, chatting, workout paused). */
export const MAX_REST_SEC = 15 * 60

/** Seconds rested before each ticked set (by set key), from the previous ticked set in the workout. */
export function restGaps(d: Pick<DraftWorkout, 'exercises'>): Record<string, number> {
  const done = d.exercises.flatMap((e) => e.sets).filter((s) => s.done && s.doneAt).sort((a, b) => a.doneAt! - b.doneAt!)
  const out: Record<string, number> = {}
  for (let i = 1; i < done.length; i++) {
    const gap = (done[i].doneAt! - done[i - 1].doneAt!) / 1000
    if (gap > 0 && gap <= MAX_REST_SEC) out[done[i].key] = gap
  }
  return out
}

export function averageRest(d: Pick<DraftWorkout, 'exercises'>): number | null {
  const g = Object.values(restGaps(d))
  return g.length ? g.reduce((a, b) => a + b, 0) / g.length : null
}

/** The next set still to do after set `si` of exercise `ei` (same exercise first, then the following ones). */
export function nextSet(d: Pick<DraftWorkout, 'exercises'>, ei: number, si: number): { ei: number; si: number } | null {
  for (let e = ei; e < d.exercises.length; e++) {
    const sets = d.exercises[e].sets
    for (let i = e === ei ? si + 1 : 0; i < sets.length; i++) if (!sets[i].done) return { ei: e, si: i }
  }
  for (let e = 0; e <= ei; e++) {
    const sets = d.exercises[e].sets
    for (let i = 0; i < sets.length; i++) if (!sets[i].done && !(e === ei && i === si)) return { ei: e, si: i }
  }
  return null
}
