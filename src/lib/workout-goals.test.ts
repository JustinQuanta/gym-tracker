import { describe, expect, it } from 'vitest'
import { averageRest, nextSet, restGaps } from './workout'
import { goalKindFor, goalProgress, goalTitle, maxReps, repUnit } from './goals'
import type { DraftExercise, DraftSet, Exercise, Goal, Workout } from './types'

const ds = (key: string, done = false, doneAt?: number, set_type: DraftSet['set_type'] = 'normal'): DraftSet => ({ key, set_type, weight: '100', reps: '5', rpe: '', done, doneAt })
const dex = (sets: DraftSet[]): DraftExercise => ({ key: Math.random() + '', exercise_id: 'x', sets } as DraftExercise)

describe('rest tracking', () => {
  const t0 = 1_000_000
  const d = { exercises: [dex([ds('a', true, t0), ds('b', true, t0 + 150e3), ds('c')]), dex([ds('d', true, t0 + 330e3), ds('e')])] }

  it('measures rest between ticked sets across exercises', () => {
    expect(restGaps(d)).toEqual({ b: 150, d: 180 })
    expect(averageRest(d)).toBe(165)
  })
  it('ignores gaps too long to be rest', () => {
    expect(restGaps({ exercises: [dex([ds('a', true, t0), ds('b', true, t0 + 20 * 60e3)])] })).toEqual({})
  })
  it('finds the next set: same exercise first, then the next one, then wraps', () => {
    expect(nextSet(d, 0, 1)).toEqual({ ei: 0, si: 2 })
    expect(nextSet(d, 1, 0)).toEqual({ ei: 1, si: 1 })
    const allDoneAfter = { exercises: [dex([ds('a'), ds('b', true)]), dex([ds('c', true)])] }
    expect(nextSet(allDoneAfter, 1, 0)).toEqual({ ei: 0, si: 0 })
    expect(nextSet({ exercises: [dex([ds('a', true)])] }, 0, 0)).toBeNull()
  })
})

const ex = (id: string, name: string, equipment: Exercise['equipment']): Exercise => ({ id, name, muscle_group: 'Back', equipment, big3: null, increment_kg: 2.5, rep_min: 5, rep_max: 12, created_by: null })
const pull = ex('pu', 'Pull Up', 'bodyweight'), plank = ex('pl', 'Plank (seconds as reps)', 'bodyweight'), row = ex('row', 'Dumbbell Row', 'dumbbell')
const wo = (daysAgo: number, sets: [string, number, number, DraftSet['set_type']?][]): Workout => ({
  id: 'w' + daysAgo, user_id: 'u', name: 'x', started_at: new Date(Date.now() - daysAgo * 864e5).toISOString(), ended_at: null, notes: null, bodyweight_kg: null, routine_id: null, workout_reactions: [],
  workout_sets: sets.map(([e, w, r, t], i) => ({ id: 's' + daysAgo + i, workout_id: 'w' + daysAgo, user_id: 'u', exercise_id: e, exercise_index: 0, set_index: i, set_type: t ?? 'normal', weight_kg: w, reps: r, rpe: null })),
})
const goal = (kind: Goal['kind'], exercise_id: string | null, target: number, start: number): Goal => ({ id: 'g', user_id: 'u', kind, exercise_id, target_kg: target, start_kg: start, deadline: null, achieved_at: null, created_at: '' })

describe('goals for any exercise', () => {
  it('uses reps for bodyweight moves and 1RM for loaded ones', () => {
    expect(goalKindFor(pull)).toBe('reps')
    expect(goalKindFor(row)).toBe('e1rm')
    expect(repUnit(plank)).toBe('sec')
    expect(goalTitle(goal('reps', 'pu', 15, 6), pull)).toBe('Pull Up 15 reps')
    expect(goalTitle(goal('reps', 'pl', 90, 30), plank)).toBe('Plank 90 sec')
  })
  it('tracks best reps in one working set, ignoring warm-ups', () => {
    const ws = [wo(20, [['pu', 0, 6]]), wo(10, [['pu', 0, 8], ['pu', 0, 20, 'warmup']]), wo(3, [['pu', 0, 10]])]
    expect(maxReps(ws, 'pu')).toBe(10)
    const p = goalProgress(goal('reps', 'pu', 15, 6), ws, pull, 70)
    expect(p.current).toBe(10)
    expect(p.pct).toBeCloseTo(4 / 9, 5)
    expect(p.reached).toBe(false)
    expect(p.eta).not.toBeNull()
  })
  it('handles weight-loss bodyweight goals', () => {
    expect(goalProgress(goal('bodyweight', null, 75, 80), [], null, 74.5).reached).toBe(true)
    expect(goalProgress(goal('bodyweight', null, 75, 80), [], null, 78).pct).toBeCloseTo(0.4, 5)
  })
})
