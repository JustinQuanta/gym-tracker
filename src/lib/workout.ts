import type { DraftExercise, DraftSet, DraftWorkout, Exercise, Profile, Routine, Workout } from './types'
import { exerciseHistory } from './stats'
import { recommend, settingsFor, fmt } from './progression'
import { uid } from './util'

export function blankSet(weight = '', reps = '', set_type: DraftSet['set_type'] = 'normal'): DraftSet {
  return { key: uid(), set_type, weight, reps, rpe: '', done: false }
}

/** New exercise block, pre-filled with the recommended target so logging is one tap per set. */
export function draftExercise(ex: Exercise, workouts: Workout[], me: Profile, setsCount?: number): DraftExercise {
  const hist = exerciseHistory(workouts.filter((w) => w.user_id === me.id), ex.id)
  const rec = recommend(hist, settingsFor(ex, me.exercise_prefs?.[ex.id]))
  const n = setsCount ?? rec.sets ?? 3
  const w = rec.weight != null ? fmt(rec.weight) : ''
  return { key: uid(), exercise_id: ex.id, sets: Array.from({ length: Math.max(1, n) }, () => blankSet(w, String(rec.reps))) }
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
export function workoutToDraft(w: Workout): DraftWorkout {
  const byEx = new Map<number, DraftExercise>()
  for (const s of [...w.workout_sets].sort((a, b) => a.exercise_index - b.exercise_index || a.set_index - b.set_index)) {
    if (!byEx.has(s.exercise_index)) byEx.set(s.exercise_index, { key: uid(), exercise_id: s.exercise_id, sets: [] })
    byEx.get(s.exercise_index)!.sets.push({ key: uid(), set_type: s.set_type, weight: fmt(Number(s.weight_kg)), reps: String(s.reps), rpe: s.rpe ? String(s.rpe) : '', done: true })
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
