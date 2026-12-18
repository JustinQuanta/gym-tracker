import type { DraftExercise, DraftSet, Exercise, ExercisePref, Profile } from './types'
import { fmt } from './progression'

/**
 * Plate entry: for barbell exercises you can type the plates on ONE side and the app adds the bar.
 * Weights are always stored as the full total, so e1RM, standards, DOTS and the leaderboard are unchanged.
 * A draft exercise with `bar` set holds per-side numbers in its sets; without it, totals.
 */
export const DEFAULT_BAR_KG = 20

export function barKg(ex: Pick<Exercise, 'name'>, pref?: ExercisePref): number {
  if (pref?.bar_kg != null && pref.bar_kg >= 0) return pref.bar_kg
  return /\bEZ\b/i.test(ex.name) ? 10 : DEFAULT_BAR_KG
}

/** Bar weight if this person enters this exercise as plates per side, otherwise undefined (enter totals). */
export function plateBar(ex: Exercise | undefined, me: Pick<Profile, 'plate_entry' | 'exercise_prefs'> | null | undefined): number | undefined {
  if (!ex || ex.equipment !== 'barbell' || me?.plate_entry === false) return undefined
  return barKg(ex, me?.exercise_prefs?.[ex.id])
}

/** Total kg -> what to show in the input (per side when plate entry is on). */
export const toEntry = (totalKg: number, bar?: number) => (bar == null ? totalKg : Math.max(0, (totalKg - bar) / 2))
export const entryText = (totalKg: number, bar?: number) => fmt(toEntry(totalKg, bar))

/** What was typed -> total kg. With plate entry, blank or 0 means just the bar. */
export function entryToTotal(typed: string, bar?: number): number {
  const w = parseFloat(typed) || 0
  return bar == null ? w : bar + 2 * w
}

export const setTotal = (ex: Pick<DraftExercise, 'bar'>, s: Pick<DraftSet, 'weight'>) => entryToTotal(s.weight, ex.bar)

/** Short load label for a set, in the unit it was typed in. */
export const entryLabel = (ex: Pick<DraftExercise, 'bar'>, s: Pick<DraftSet, 'weight'>) =>
  ex.bar == null ? `${s.weight || 0} kg` : `${s.weight || 0} kg/side`
