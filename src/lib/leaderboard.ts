import type { Big3, Exercise, Profile, Workout } from './types'
import { e1rm, dots } from './strength'
import { isWorking, prsInWorkout, weekStreak } from './stats'

export const BIG3: Big3[] = ['squat', 'bench', 'deadlift']

export interface LiftChange { lift: Big3; baseline: number; current: number; pct: number }

export interface Standing {
  profile: Profile
  /** Big 3 improvement vs. your own starting point, in % (null = not enough data). */
  improvement: number | null
  lifts: LiftChange[]
  sessions: number
  target: number
  consistency: number // sessions / target, 0–1+
  prs: number
  dots: number
  streak: number
}

function bestIn(workouts: Workout[], exId: string): number {
  let best = 0
  for (const w of workouts) for (const s of w.workout_sets)
    if (s.exercise_id === exId && isWorking(s)) best = Math.max(best, e1rm(Number(s.weight_kg), s.reps))
  return best
}

/**
 * Fair, capability-relative standings.
 * - Improvement: best Big-3 e1RM in the period vs. your baseline (your best before the period, or — if you're new —
 *   your first session in the period). Expressed as % of your own baseline, so a 60 kg bencher adding 6 kg (+10%)
 *   beats a 120 kg bencher adding 6 kg (+5%).
 * - Consistency: sessions logged vs. your own weekly goal over the period.
 */
export function standings(people: Profile[], all: Workout[], exercises: Exercise[], days: number | null, now = new Date()): Standing[] {
  const start = days ? now.getTime() - days * 864e5 : 0
  const big3 = BIG3.map((k) => exercises.find((e) => e.big3 === k)).filter(Boolean) as Exercise[]

  return people.map((p) => {
    const mine = all.filter((w) => w.user_id === p.id).sort((a, b) => a.started_at.localeCompare(b.started_at))
    const before = mine.filter((w) => +new Date(w.started_at) < start)
    const during = mine.filter((w) => +new Date(w.started_at) >= start)

    const lifts: LiftChange[] = []
    for (const ex of big3) {
      const cur = bestIn(during, ex.id)
      if (!cur) continue
      let base = bestIn(before, ex.id)
      if (!base) {
        const first = during.find((w) => w.workout_sets.some((s) => s.exercise_id === ex.id && isWorking(s)))
        base = first ? bestIn([first], ex.id) : 0
      }
      if (base) lifts.push({ lift: ex.big3!, baseline: base, current: Math.max(cur, base), pct: (Math.max(cur, base) / base - 1) * 100 })
    }
    const baseSum = lifts.reduce((a, l) => a + l.baseline, 0)
    const curSum = lifts.reduce((a, l) => a + l.current, 0)
    const improvement = lifts.length ? (curSum / baseSum - 1) * 100 : null

    const firstAt = mine[0] ? +new Date(mine[0].started_at) : now.getTime()
    const spanDays = Math.max(1, (now.getTime() - Math.max(start, firstAt)) / 864e5)
    const target = Math.max(1, Math.round((spanDays / 7) * p.weekly_goal))
    const prs = during.reduce((a, w) => a + prsInWorkout(w, all).filter((x) => x.kind === 'e1rm').length, 0)

    const totals = big3.map((ex) => bestIn(mine, ex.id))
    const total = totals.reduce((a, b) => a + b, 0)
    const score = totals.every(Boolean) && p.sex && p.bodyweight_kg ? dots(total, Number(p.bodyweight_kg), p.sex) : 0

    return {
      profile: p, improvement, lifts, sessions: during.length, target,
      consistency: during.length / target, prs, dots: score, streak: weekStreak(all, p.id, p.weekly_goal, now),
    }
  })
}

export type Board = 'improvement' | 'consistency' | 'prs' | 'dots'

export function rank(list: Standing[], board: Board): Standing[] {
  const v = (s: Standing) =>
    board === 'improvement' ? s.improvement ?? -Infinity : board === 'consistency' ? s.consistency : board === 'prs' ? s.prs : s.dots
  return [...list].sort((a, b) => v(b) - v(a) || b.streak - a.streak)
}
