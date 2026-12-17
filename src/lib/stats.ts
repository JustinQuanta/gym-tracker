import type { Workout, WorkoutSet } from './types'
import { e1rm } from './strength'

export const isWorking = (s: Pick<WorkoutSet, 'set_type'>) => s.set_type !== 'warmup'

export interface Session {
  workoutId: string
  date: string
  sets: WorkoutSet[] // working sets for one exercise
  bestE1rm: number
  topWeight: number
  volume: number
}

/** Per-exercise session history, newest first. */
export function exerciseHistory(workouts: Workout[], exerciseId: string): Session[] {
  const out: Session[] = []
  for (const w of workouts) {
    const sets = w.workout_sets
      .filter((s) => s.exercise_id === exerciseId && isWorking(s))
      .sort((a, b) => a.set_index - b.set_index)
    if (!sets.length) continue
    out.push({
      workoutId: w.id,
      date: w.started_at,
      sets,
      bestE1rm: Math.max(...sets.map((s) => e1rm(Number(s.weight_kg), s.reps))),
      topWeight: Math.max(...sets.map((s) => Number(s.weight_kg))),
      volume: sets.reduce((a, s) => a + Number(s.weight_kg) * s.reps, 0),
    })
  }
  return out.sort((a, b) => b.date.localeCompare(a.date))
}

/** All sets of an exercise from the most recent workout that had it (including warm-ups), for the "Previous" column. */
export function previousSets(workouts: Workout[], exerciseId: string, excludeWorkoutId?: string): WorkoutSet[] {
  const sorted = [...workouts].sort((a, b) => b.started_at.localeCompare(a.started_at))
  for (const w of sorted) {
    if (w.id === excludeWorkoutId) continue
    const sets = w.workout_sets.filter((s) => s.exercise_id === exerciseId).sort((a, b) => a.set_index - b.set_index)
    if (sets.length) return sets
  }
  return []
}

export function bestE1rm(workouts: Workout[], exerciseId: string): number {
  let best = 0
  for (const w of workouts)
    for (const s of w.workout_sets)
      if (s.exercise_id === exerciseId && isWorking(s)) best = Math.max(best, e1rm(Number(s.weight_kg), s.reps))
  return best
}

export interface PR {
  exerciseId: string
  kind: 'e1rm' | 'weight' | 'reps'
  value: number
  set: WorkoutSet
}

/** PRs set in `workout`, compared to every earlier workout by the same user. */
export function prsInWorkout(workout: Workout, all: Workout[]): PR[] {
  const earlier = all.filter((w) => w.user_id === workout.user_id && w.started_at < workout.started_at && w.id !== workout.id)
  const prs: PR[] = []
  const exIds = [...new Set(workout.workout_sets.filter(isWorking).map((s) => s.exercise_id))]
  for (const ex of exIds) {
    const prevSets = earlier.flatMap((w) => w.workout_sets).filter((s) => s.exercise_id === ex && isWorking(s))
    if (!prevSets.length) continue // first time isn't a PR, it's a baseline
    const prevE1 = Math.max(...prevSets.map((s) => e1rm(Number(s.weight_kg), s.reps)))
    const prevW = Math.max(...prevSets.map((s) => Number(s.weight_kg)))
    const cur = workout.workout_sets.filter((s) => s.exercise_id === ex && isWorking(s))
    const bestE = cur.reduce((b, s) => (e1rm(Number(s.weight_kg), s.reps) > e1rm(Number(b.weight_kg), b.reps) ? s : b), cur[0])
    const bestW = cur.reduce((b, s) => (Number(s.weight_kg) > Number(b.weight_kg) ? s : b), cur[0])
    const curE = e1rm(Number(bestE.weight_kg), bestE.reps)
    if (Number(bestW.weight_kg) > prevW + 0.01) prs.push({ exerciseId: ex, kind: 'weight', value: Number(bestW.weight_kg), set: bestW })
    if (curE > prevE1 + 0.01) prs.push({ exerciseId: ex, kind: 'e1rm', value: curE, set: bestE })
  }
  return prs
}

/* ---------------- Weekly goal & streak (weeks start Monday) ---------------- */
export function weekStart(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  const day = (x.getDay() + 6) % 7 // Mon=0
  x.setDate(x.getDate() - day)
  return x
}

export function sessionsInWeek(workouts: Workout[], userId: string, ref = new Date()): number {
  const s = weekStart(ref).getTime()
  const e = s + 7 * 864e5
  return workouts.filter((w) => w.user_id === userId && +new Date(w.started_at) >= s && +new Date(w.started_at) < e).length
}

/** Consecutive weeks hitting the weekly goal. The current week counts once it's hit, but doesn't break the streak while in progress. */
export function weekStreak(workouts: Workout[], userId: string, goal: number, ref = new Date()): number {
  let streak = 0
  const cur = weekStart(ref)
  if (sessionsInWeek(workouts, userId, cur) >= goal) streak++
  const d = new Date(cur)
  for (let i = 0; i < 520; i++) {
    d.setDate(d.getDate() - 7)
    if (sessionsInWeek(workouts, userId, d) >= goal) streak++
    else break
  }
  return streak
}

export function workoutVolume(w: Workout): number {
  return w.workout_sets.filter(isWorking).reduce((a, s) => a + Number(s.weight_kg) * s.reps, 0)
}

export function durationMin(w: { started_at: string; ended_at: string | null }): number {
  if (!w.ended_at) return 0
  return Math.max(1, Math.round((+new Date(w.ended_at) - +new Date(w.started_at)) / 60000))
}

/** Linear-regression trend of best e1RM per session, in kg per week (needs ≥3 sessions in the window). */
export function e1rmTrendPerWeek(history: Session[], days = 120): number | null {
  const cutoff = Date.now() - days * 864e5
  const pts = history.filter((s) => +new Date(s.date) >= cutoff).map((s) => [+new Date(s.date) / (7 * 864e5), s.bestE1rm])
  if (pts.length < 3) return null
  const n = pts.length
  const mx = pts.reduce((a, p) => a + p[0], 0) / n
  const my = pts.reduce((a, p) => a + p[1], 0) / n
  let num = 0, den = 0
  for (const [x, y] of pts) { num += (x - mx) * (y - my); den += (x - mx) ** 2 }
  return den ? num / den : null
}
