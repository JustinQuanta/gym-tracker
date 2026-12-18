import { describe, expect, it } from 'vitest'
import { recommend, platesPerSide, warmupSets, lightWarmupSets } from './progression'
import { e1rm, standardFor, dots } from './strength'
import { weekStreak, prsInWorkout } from './stats'
import type { Session } from './stats'
import type { Workout, WorkoutSet } from './types'

const S = { rep_min: 5, rep_max: 8, increment_kg: 2.5, rest_sec: 180 }
const set = (w: number, r: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id: Math.random() + '', workout_id: 'w', user_id: 'u', exercise_id: 'bench', exercise_index: 0, set_index: 0, set_type: 'normal', weight_kg: w, reps: r, rpe: null, ...extra })
const sess = (daysAgo: number, sets: WorkoutSet[]): Session => ({ workoutId: 'w' + daysAgo, date: new Date(Date.now() - daysAgo * 864e5).toISOString(), sets, bestE1rm: Math.max(...sets.map((s) => e1rm(s.weight_kg, s.reps))), topWeight: Math.max(...sets.map((s) => s.weight_kg)), volume: 0 })

describe('double progression', () => {
  it('asks for a baseline with no history', () => expect(recommend([], S).kind).toBe('start'))
  it('adds weight when every set hits the top of the range', () => {
    const r = recommend([sess(3, [set(80, 8), set(80, 8), set(80, 8)])], S)
    expect(r).toMatchObject({ kind: 'increase', weight: 82.5, reps: 5, sets: 3 })
  })
  it('keeps the weight and adds a rep inside the range', () => {
    expect(recommend([sess(3, [set(80, 7), set(80, 6), set(80, 6)])], S)).toMatchObject({ kind: 'push', weight: 80, reps: 7 })
  })
  it('repeats after one missed session, deloads after two', () => {
    expect(recommend([sess(3, [set(100, 4), set(100, 5)])], S).kind).toBe('repeat')
    const r = recommend([sess(3, [set(100, 4)]), sess(6, [set(100, 3)])], S)
    expect(r).toMatchObject({ kind: 'deload', weight: 90 })
  })
  it('uses the working weight for top set + back-offs', () => {
    expect(recommend([sess(3, [set(100, 5), set(90, 8), set(90, 8)])], S)).toMatchObject({ kind: 'increase', weight: 92.5, sets: 3 })
  })
  it('eases back in after a long break', () => expect(recommend([sess(30, [set(100, 6)])], S)).toMatchObject({ kind: 'return', weight: 90 }))
  it('holds weight when the top of the range was a grind', () => expect(recommend([sess(2, [set(80, 8, { rpe: 10 })])], S).kind).toBe('repeat'))
})

describe('strength maths', () => {
  it('e1RM', () => { expect(e1rm(100, 1)).toBe(100); expect(e1rm(100, 5)).toBeCloseTo(116.67, 1) })
  it('places an 80 kg man benching 100 kg at intermediate', () => {
    const s = standardFor('bench', 100, 80, 'male', 30)
    expect(s.tier).toBe('Intermediate'); expect(s.nextTier).toBe('Advanced'); expect(s.nextTierKg).toBe(140)
    expect(s.percentile).toBeGreaterThanOrEqual(50); expect(s.percentile).toBeLessThan(80)
  })
  it('DOTS in a sane range', () => { const d = dots(500, 83, 'male'); expect(d).toBeGreaterThan(330); expect(d).toBeLessThan(360) })
  it('plates per side', () => { expect(platesPerSide(100).plates).toEqual([25, 15]); expect(platesPerSide(61.25)).toEqual({ plates: [20], remainder: 1.25 }) })
  it('gives dumbbell and machine warm-ups rounded to their step', () => {
    expect(lightWarmupSets(20, 2)).toEqual([{ weight: 10, reps: 8 }, { weight: 16, reps: 4 }])
    expect(lightWarmupSets(45, 5)).toEqual([{ weight: 25, reps: 8 }, { weight: 35, reps: 4 }])
    expect(lightWarmupSets(4, 2)).toEqual([{ weight: 2, reps: 8 }])
  })
  it('gives two warm-up sets that ramp below working weight', () => {
    expect(warmupSets(100)).toEqual([{ weight: 50, reps: 5 }, { weight: 75, reps: 3 }])
    expect(warmupSets(140)).toEqual([{ weight: 70, reps: 5 }, { weight: 105, reps: 3 }])
    expect(warmupSets(25)).toEqual([{ weight: 20, reps: 10 }])
    for (const kg of [32.5, 40, 60, 87.5, 200]) {
      const w = warmupSets(kg)
      expect(w.length).toBeLessThanOrEqual(2)
      expect(Math.max(...w.map((x) => x.weight))).toBeLessThan(kg)
    }
  })
})

describe('streaks and PRs', () => {
  const wk = (daysAgo: number, sets: WorkoutSet[] = [set(80, 5)]): Workout => ({ id: 'w' + daysAgo + Math.random(), user_id: 'u', name: 'x', started_at: new Date(Date.now() - daysAgo * 864e5).toISOString(), ended_at: null, notes: null, bodyweight_kg: null, routine_id: null, workout_sets: sets, workout_reactions: [] })
  it('counts consecutive weeks meeting the goal', () => {
    const ref = new Date('2026-12-16T12:00:00') // Wednesday
    const mk = (iso: string) => ({ ...wk(0), started_at: new Date(iso).toISOString() })
    const ws = [mk('2026-12-14T10:00'), mk('2026-12-15T10:00'), mk('2026-12-08T10:00'), mk('2026-12-10T10:00'), mk('2026-12-01T10:00')]
    expect(weekStreak(ws, 'u', 2, ref)).toBe(2)
  })
  it('detects PRs only against earlier workouts', () => {
    const a = wk(7, [set(80, 5)]), b = wk(1, [set(85, 5)])
    expect(prsInWorkout(b, [a, b]).map((p) => p.kind).sort()).toEqual(['e1rm', 'weight'])
    expect(prsInWorkout(a, [a, b])).toEqual([])
  })
})
