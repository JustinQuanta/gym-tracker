import type { Exercise, Goal, Workout } from './types'
import { bestE1rm, exerciseHistory, isWorking } from './stats'
import { kg } from './util'

/** Bodyweight moves (pull-ups, dips, planks…) are tracked by reps in one set; everything else by estimated 1RM. */
export const goalKindFor = (ex: Exercise | null | undefined): 'e1rm' | 'reps' => (ex?.equipment === 'bodyweight' ? 'reps' : 'e1rm')

/** "Plank (seconds as reps)" counts seconds. */
export const repUnit = (ex: Exercise | null | undefined) => (ex && /second/i.test(ex.name) ? 'sec' : 'reps')

export const shortName = (ex: Exercise | null | undefined) => ex?.name.replace(/ \(.*\)/, '') ?? 'Exercise'

export function maxReps(workouts: Workout[], exerciseId: string): number {
  let best = 0
  for (const w of workouts) for (const s of w.workout_sets) if (s.exercise_id === exerciseId && isWorking(s)) best = Math.max(best, s.reps)
  return best
}

/** Current value of the thing a goal measures. */
export function goalCurrent(kind: Goal['kind'], workouts: Workout[], ex: Exercise | null, bodyweight: number | null): number {
  if (kind === 'bodyweight') return Number(bodyweight ?? 0)
  if (!ex) return 0
  return kind === 'reps' ? maxReps(workouts, ex.id) : bestE1rm(workouts, ex.id)
}

export function fmtGoalValue(kind: Goal['kind'], v: number, ex: Exercise | null): string {
  return kind === 'reps' ? `${Math.round(v)} ${repUnit(ex)}` : `${kg(v)} kg`
}

export function goalTitle(g: Pick<Goal, 'kind' | 'target_kg'>, ex: Exercise | null): string {
  return g.kind === 'bodyweight' ? `Bodyweight ${kg(Number(g.target_kg))} kg` : `${shortName(ex)} ${fmtGoalValue(g.kind, Number(g.target_kg), ex)}`
}

export function goalMetricLabel(kind: Goal['kind'], ex: Exercise | null): string {
  return kind === 'bodyweight' ? 'Bodyweight' : kind === 'reps' ? (repUnit(ex) === 'sec' ? 'Longest hold' : 'Most reps in one set') : ex?.equipment === 'dumbbell' ? 'Estimated 1RM per dumbbell' : 'Estimated 1RM'
}

/** Linear trend (units per week) of the per-session value over the last `days`. */
function trendPerWeek(points: { date: string; v: number }[], days = 120): number | null {
  const cutoff = Date.now() - days * 864e5
  const pts = points.filter((p) => +new Date(p.date) >= cutoff).map((p) => [+new Date(p.date) / (7 * 864e5), p.v])
  if (pts.length < 3) return null
  const n = pts.length
  const mx = pts.reduce((a, p) => a + p[0], 0) / n
  const my = pts.reduce((a, p) => a + p[1], 0) / n
  let num = 0, den = 0
  for (const [x, y] of pts) { num += (x - mx) * (y - my); den += (x - mx) ** 2 }
  return den ? num / den : null
}

export interface GoalProgress { current: number; start: number; target: number; pct: number; reached: boolean; eta: Date | null }

export function goalProgress(g: Goal, workouts: Workout[], ex: Exercise | null, bodyweight: number | null): GoalProgress {
  const current = goalCurrent(g.kind, workouts, ex, bodyweight)
  const start = Number(g.start_kg ?? current)
  const target = Number(g.target_kg)
  const span = target - start
  const pct = span === 0 ? 1 : (current - start) / span
  const reached = g.kind === 'bodyweight' && span < 0 ? current <= target : current >= target
  let eta: Date | null = null
  if (g.kind !== 'bodyweight' && ex && !reached) {
    const hist = exerciseHistory(workouts, ex.id)
    const rate = trendPerWeek(hist.map((s) => ({ date: s.date, v: g.kind === 'reps' ? Math.max(...s.sets.map((x) => x.reps)) : s.bestE1rm })))
    const min = g.kind === 'reps' ? 0.1 : 0.05
    if (rate && rate > min) eta = new Date(Date.now() + ((target - current) / rate) * 7 * 864e5)
  }
  return { current, start, target, pct: Math.max(0, Math.min(1, pct)), reached, eta }
}
