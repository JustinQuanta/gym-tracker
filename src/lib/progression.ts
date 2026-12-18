import type { Exercise, ExercisePref } from './types'
import type { Session } from './stats'

export interface Settings {
  rep_min: number
  rep_max: number
  increment_kg: number
  rest_sec: number
}

export function settingsFor(ex: Exercise, pref?: ExercisePref): Settings {
  const defaultRest = ex.big3 ? 180 : ex.equipment === 'barbell' ? 150 : 90
  return {
    rep_min: pref?.rep_min ?? ex.rep_min,
    rep_max: pref?.rep_max ?? ex.rep_max,
    increment_kg: pref?.increment_kg ?? Number(ex.increment_kg),
    rest_sec: pref?.rest_sec ?? defaultRest,
  }
}

export type RecKind = 'start' | 'increase' | 'repeat' | 'push' | 'deload' | 'return'

export interface Recommendation {
  kind: RecKind
  weight: number | null
  reps: number
  sets: number
  headline: string
  reason: string
  note?: string
}

export function roundTo(x: number, step: number) {
  if (!step) return Math.round(x * 2) / 2
  return Math.round(x / step) * step
}

/**
 * Double progression, the method used by most coaching apps:
 *  1. Pick a rep range (e.g. 5–8). Keep the weight until you hit the TOP of the range on every working set.
 *  2. Then add the smallest sensible increment and start again at the BOTTOM of the range.
 *  3. Missing the bottom of the range twice in a row at the same weight → deload ~10%.
 *  4. Back after 3+ weeks off → restart at ~90%.
 */
export function recommend(history: Session[], s: Settings, now = new Date()): Recommendation {
  if (!history.length) {
    return {
      kind: 'start', weight: null, reps: s.rep_min, sets: 3,
      headline: `Find your ${s.rep_min}–${s.rep_max} rep weight`,
      reason: `First time logging this. Pick a weight you can lift for ${s.rep_max} reps with 2–3 reps left in the tank.`,
    }
  }
  const step = s.increment_kg >= 2.5 ? 2.5 : s.increment_kg || 1
  const last = history[0]
  // Working weight = the weight used for the most sets (ties → heavier), so "top set + back-offs" is handled sensibly.
  const counts = new Map<number, number>()
  for (const x of last.sets) counts.set(Number(x.weight_kg), (counts.get(Number(x.weight_kg)) ?? 0) + 1)
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]
  const atTop = last.sets.filter((x) => Number(x.weight_kg) === top)
  const sets = Math.max(last.sets.length, 1)
  const minReps = Math.min(...atTop.map((x) => x.reps))
  const rpes = atTop.map((x) => x.rpe).filter((r): r is number => r != null)
  const avgRpe = rpes.length ? rpes.reduce((a, b) => a + Number(b), 0) / rpes.length : null
  const daysSince = (now.getTime() - new Date(last.date).getTime()) / 864e5
  const note = stallNote(history)

  if (daysSince > 21) {
    const w = roundTo(top * 0.9, step)
    return {
      kind: 'return', weight: w, reps: s.rep_min, sets,
      headline: `Ease back in: ${load(w)} × ${s.rep_min}`,
      reason: `It's been ${Math.round(daysSince)} days. Start ~10% lighter and you'll be back to ${fmt(top)} kg within 2–3 sessions.`,
      note,
    }
  }

  if (minReps >= s.rep_max && (avgRpe == null || avgRpe <= 9)) {
    const w = top + s.increment_kg
    return {
      kind: 'increase', weight: w, reps: s.rep_min, sets,
      headline: `Go up: ${load(w)} × ${s.rep_min}`,
      reason: `You hit ${s.rep_max}+ reps on every set at ${fmt(top)} kg. Add ${fmt(s.increment_kg)} kg and work back up the rep range.`,
      note,
    }
  }

  if (minReps >= s.rep_max) {
    return {
      kind: 'repeat', weight: top, reps: s.rep_max, sets,
      headline: `Own it: ${load(top)} × ${s.rep_max}`,
      reason: `You hit the top of the range but it was a grind (RPE ${avgRpe?.toFixed(1)}). Repeat it and make it look easy before adding weight.`,
      note,
    }
  }

  if (minReps < s.rep_min) {
    const prev = history[1]
    const prevAtTop = prev ? prev.sets.filter((x) => Number(x.weight_kg) === top) : []
    const prevMissed = prevAtTop.length > 0 && Math.min(...prevAtTop.map((x) => x.reps)) < s.rep_min
    if (prevMissed) {
      const w = roundTo(top * 0.9, step)
      return {
        kind: 'deload', weight: w, reps: s.rep_max, sets,
        headline: `Deload: ${load(w)} × ${s.rep_max}`,
        reason: `Two sessions in a row under ${s.rep_min} reps at ${fmt(top)} kg. Drop ~10%, rebuild momentum, and you'll pass it next cycle.`,
        note,
      }
    }
    return {
      kind: 'repeat', weight: top, reps: s.rep_min, sets,
      headline: `Repeat: ${load(top)} × ${s.rep_min}`,
      reason: `Last time a set fell short of ${s.rep_min} reps. Same weight, rest a bit longer, and hit ${s.rep_min}+ on every set.`,
      note,
    }
  }

  const target = Math.min(s.rep_max, minReps + 1)
  return {
    kind: 'push', weight: top, reps: target, sets,
    headline: `Beat last time: ${load(top)} × ${target}`,
    reason: `Same weight, one more rep on every set. Hit ${s.rep_max} on all sets and the weight goes up.`,
    note,
  }
}

function stallNote(history: Session[]): string | undefined {
  if (history.length < 5) return undefined
  const recent = history.slice(0, 3).map((h) => h.bestE1rm)
  const before = Math.max(...history.slice(3, 8).map((h) => h.bestE1rm))
  if (Math.max(...recent) <= before) return 'No e1RM progress in 3 sessions. Consider a deload week or switching rep range.'
  return undefined
}

export const fmt = (n: number) => (Math.round(n * 100) / 100).toString()

/** "Bodyweight" for unloaded bodyweight sets, otherwise "82.5 kg". */
export const load = (w: number) => (w > 0 ? `${fmt(w)} kg` : 'Bodyweight')

/** Dumbbell weights are logged per dumbbell (a pair of 20s = 20 kg), the usual convention in gym apps and strength tables. */
export const perDumbbell = (ex?: Pick<Exercise, 'equipment'> | null) => ex?.equipment === 'dumbbell'
export const PER_DUMBBELL_HINT = 'Enter the weight of one dumbbell'

/* ---------------- Warm-up generator & plate calculator ---------------- */
/** Two quick ramp-up sets (about 50% x 5, then 75% x 3), or just the empty bar when the work weight is light. */
export function warmupSets(workWeight: number, bar = 20): { weight: number; reps: number }[] {
  if (workWeight <= bar + 10) return [{ weight: bar, reps: 10 }]
  const plan: [number, number][] = [[0.5, 5], [0.75, 3]]
  const out: { weight: number; reps: number }[] = []
  for (const [pct, reps] of plan) {
    const w = Math.min(Math.max(bar, roundTo(workWeight * pct, 2.5)), workWeight - 2.5)
    if (!out.length || w > out[out.length - 1].weight) out.push({ weight: w, reps })
  }
  return out
}

/** Warm-ups for dumbbells, machines and cables: two lighter sets (about 50% x 8, then 75% x 4), rounded to the exercise's step. */
export function lightWarmupSets(workWeight: number, step = 2.5): { weight: number; reps: number }[] {
  const s = step > 0 ? step : 1
  const out: { weight: number; reps: number }[] = []
  for (const [pct, reps] of [[0.5, 8], [0.75, 4]] as [number, number][]) {
    const w = Math.min(roundTo(workWeight * pct, s), workWeight - s)
    if (w > 0 && (!out.length || w > out[out.length - 1].weight)) out.push({ weight: w, reps })
  }
  return out
}

export const WARMUP_EQUIPMENT: Exercise['equipment'][] = ['barbell', 'dumbbell', 'machine', 'cable']

export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25]

export function platesPerSide(total: number, bar = 20, plates = PLATES_KG): { plates: number[]; remainder: number } {
  let side = (total - bar) / 2
  const out: number[] = []
  if (side <= 0) return { plates: out, remainder: 0 }
  for (const p of plates) {
    while (side >= p - 1e-9) { out.push(p); side -= p }
  }
  return { plates: out, remainder: Math.round(side * 2 * 100) / 100 }
}
