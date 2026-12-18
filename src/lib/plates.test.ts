import { describe, expect, it } from 'vitest'
import { barKg, entryText, entryToTotal, plateBar } from './plates'
import type { Exercise } from './types'

const ex = (name: string, equipment: Exercise['equipment']) => ({ id: name, name, equipment } as Exercise)

describe('plate entry', () => {
  it('converts plates per side to totals and back', () => {
    expect(entryToTotal('20', 20)).toBe(60)
    expect(entryToTotal('21.25', 20)).toBe(62.5)
    expect(entryToTotal('', 20)).toBe(20) // just the bar
    expect(entryToTotal('60')).toBe(60) // total entry
    expect(entryText(62.5, 20)).toBe('21.25')
    expect(entryText(15, 20)).toBe('0')
  })
  it('only applies to barbell exercises and respects the setting', () => {
    expect(plateBar(ex('Squat (Barbell)', 'barbell'), { plate_entry: true, exercise_prefs: {} })).toBe(20)
    expect(plateBar(ex('Squat (Barbell)', 'barbell'), { plate_entry: false, exercise_prefs: {} })).toBeUndefined()
    expect(plateBar(ex('Dumbbell Curl', 'dumbbell'), { plate_entry: true, exercise_prefs: {} })).toBeUndefined()
    expect(plateBar(ex('Squat (Barbell)', 'barbell'), { exercise_prefs: { 'Squat (Barbell)': { bar_kg: 15 } } })).toBe(15)
    expect(barKg(ex('Skull Crusher (EZ Bar)', 'barbell'))).toBe(10)
  })
})
