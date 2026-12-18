import { describe, expect, it } from 'vitest'
import { rank, sharedLifts, standings, ALL_CAP_PCT } from './leaderboard'
import type { Exercise, Profile, Workout } from './types'

const NOW = new Date('2026-12-17T12:00:00Z')
const ex = (id: string, big3: Exercise['big3']): Exercise => ({ id, name: id, muscle_group: 'x', equipment: 'barbell', big3, increment_kg: 2.5, rep_min: 5, rep_max: 8, created_by: null })
const EX = [ex('sq', 'squat'), ex('bp', 'bench'), ex('dl', 'deadlift')]
const person = (id: string, goal = 2): Profile => ({ id, display_name: id, sex: 'male', birth_year: 1995, bodyweight_kg: 80, weekly_goal: goal, reminders_enabled: false, reminder_days: [], reminder_time: '18:00', timezone: 'UTC', color: '#fff', exercise_prefs: {} })
let n = 0
const wo = (user: string, daysAgo: number, lifts: [string, number, number][]): Workout => {
  const id = 'w' + n++
  return {
    id, user_id: user, name: 'x', started_at: new Date(NOW.getTime() - daysAgo * 864e5).toISOString(), ended_at: null, notes: null, bodyweight_kg: null, routine_id: null, workout_reactions: [],
    workout_sets: lifts.map(([e, w, r], i) => ({ id: id + i, workout_id: id, user_id: user, exercise_id: e, exercise_index: i, set_index: 0, set_type: 'normal', weight_kg: w, reps: r, rpe: null })),
  }
}

describe('leaderboard', () => {
  // Strong lifter adds 6 kg to a 120 kg bench (+5%); newer lifter adds 6 kg to 60 kg (+10%).
  const strong = person('strong'), newer = person('newer'), idle = person('idle')
  const all = [
    wo('strong', 60, [['bp', 120, 1]]), wo('strong', 10, [['bp', 126, 1]]),
    wo('newer', 60, [['bp', 60, 1]]), wo('newer', 10, [['bp', 66, 1]]),
  ]
  const list = standings([strong, newer, idle], all, EX, 28, NOW)

  it('measures improvement against your own baseline', () => {
    const by = Object.fromEntries(list.map((s) => [s.profile.id, s]))
    expect(by.strong.improvement).toBeCloseTo(5, 5)
    expect(by.newer.improvement).toBeCloseTo(10, 5)
    expect(by.idle.improvement).toBeNull()
    expect(rank(list, 'improvement').map((s) => s.profile.id)).toEqual(['newer', 'strong', 'idle'])
  })

  it('uses the first session as baseline for someone new to the app', () => {
    const fresh = [wo('newer', 20, [['sq', 100, 1]]), wo('newer', 5, [['sq', 110, 1]])]
    const [s] = standings([newer], fresh, EX, 28, NOW)
    expect(s.improvement).toBeCloseTo(10, 5)
    expect(s.lifts[0]).toMatchObject({ lift: 'squat', baseline: 100, current: 110 })
  })

  it('never reports a drop below baseline as negative improvement', () => {
    const [s] = standings([strong], [wo('strong', 60, [['bp', 120, 1]]), wo('strong', 3, [['bp', 110, 1]])], EX, 28, NOW)
    expect(s.improvement).toBe(0)
  })

  it('scores consistency against each person\'s own weekly goal', () => {
    const three = person('three', 3)
    const ws = [1, 4, 8, 11, 15, 18].map((d) => wo('three', d, [['bp', 60, 5]]))
    const [s] = standings([three], [wo('three', 40, [['bp', 60, 5]]), ...ws], EX, 28, NOW)
    expect(s.sessions).toBe(6)
    expect(s.target).toBe(12) // 4 weeks × 3
    expect(s.consistency).toBeCloseTo(0.5, 5)
  })

  it('counts e1RM PRs in the period', () => {
    const [s] = standings([strong], all, EX, 28, NOW)
    expect(s.prs).toBe(1)
  })

  it('scores every weighted exercise vs. your own baseline, with a cap and a 2-session minimum', () => {
    const p = person('p')
    const ws = [
      wo('p', 40, [['pec', 40, 10]]), wo('p', 5, [['pec', 44, 10]]), // +10%
      wo('p', 20, [['curl', 10, 10]]), wo('p', 3, [['curl', 20, 10]]), // +100% -> capped at 50
      wo('p', 2, [['once', 50, 5]]), // only one session: ignored
    ]
    const [s] = standings([p], ws, [...EX, ex('pec', null), ex('curl', null), ex('once', null)], 28, NOW)
    expect(s.allLifts.map((l) => l.exerciseId).sort()).toEqual(['curl', 'pec'])
    expect(s.allLifts.find((l) => l.exerciseId === 'curl')).toMatchObject({ pct: ALL_CAP_PCT, capped: true })
    expect(s.improvementAll).toBeCloseTo((10 + 50) / 2, 5)
  })

  it('compares shared non-Big-3 exercises per kg of bodyweight', () => {
    const a = { ...person('a'), bodyweight_kg: 56 }, b = { ...person('b'), bodyweight_kg: 80 }
    const ws = [wo('a', 3, [['db', 22, 1], ['bp', 60, 1]]), wo('b', 3, [['db', 28, 1], ['bp', 80, 1]]), wo('b', 2, [['only', 50, 1]])]
    const rows = sharedLifts(a, b, ws, [...EX, ex('db', null), ex('only', null)])
    expect(rows.map((r) => r.exerciseId)).toEqual(['db'])
    expect(rows[0].aRatio).toBeCloseTo(22 / 56, 5)
    expect(rows[0].bRatio).toBeCloseTo(28 / 80, 5)
  })
})
