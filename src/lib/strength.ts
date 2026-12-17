import type { Big3, Sex } from './types'

/** Estimated one-rep max. Epley for most reps, exact for singles, capped at 12 reps (estimates get unreliable). */
export function e1rm(weight: number, reps: number): number {
  if (!weight || !reps) return 0
  if (reps === 1) return weight
  const r = Math.min(reps, 12)
  return weight * (1 + r / 30)
}

/** Weight you should be able to lift for `reps`, given an e1RM (inverse Epley). */
export function weightForReps(oneRm: number, reps: number): number {
  if (reps <= 1) return oneRm
  return oneRm / (1 + Math.min(reps, 12) / 30)
}

export const TIERS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'] as const
export type Tier = (typeof TIERS)[number]

/**
 * Bodyweight-ratio strength standards for gym-goers (1RM ÷ bodyweight), in the style
 * popularised by StrengthLevel.com. Each tier marks roughly the share of gym lifters
 * you're stronger than: 5% / 20% / 50% / 80% / 95%.
 */
const RATIOS: Record<Sex, Record<Big3, number[]>> = {
  male: {
    squat: [0.75, 1.25, 1.5, 2.25, 2.75],
    bench: [0.5, 0.75, 1.25, 1.75, 2.0],
    deadlift: [1.0, 1.5, 2.0, 2.5, 3.0],
  },
  female: {
    squat: [0.5, 0.75, 1.25, 1.5, 2.0],
    bench: [0.25, 0.5, 0.75, 1.0, 1.5],
    deadlift: [0.5, 1.0, 1.25, 1.75, 2.5],
  },
}
const TIER_PCT = [5, 20, 50, 80, 95]

/**
 * Raw, drug-tested powerlifting meet results, 90th percentile (1RM ÷ bodyweight).
 * Source: "Normative data for the squat, bench press and deadlift exercises in powerlifting:
 * data from 809,986 competition entries" (2024, PubMed 39060209).
 */
export const COMPETITION_P90: Record<Sex, Record<Big3, number>> = {
  male: { squat: 2.83, bench: 1.95, deadlift: 3.25 },
  female: { squat: 2.26, bench: 1.35, deadlift: 2.66 },
}

/** Age factor relative to young adults (from the same study's age-group decline). */
export function ageFactor(age: number | null): number {
  if (!age || age < 40) return 1
  if (age < 60) return 0.88
  if (age < 80) return 0.72
  return 0.61
}

export interface StandardResult {
  ratio: number
  tierIndex: number // -1 = below Beginner
  tier: Tier | 'Untrained'
  nextTier: Tier | null
  nextTierKg: number | null
  thresholdsKg: number[]
  percentile: number
  competitionP90Kg: number
}

export function standardFor(lift: Big3, oneRm: number, bodyweight: number, sex: Sex, age: number | null): StandardResult {
  const af = ageFactor(age)
  const ratios = RATIOS[sex][lift].map((r) => r * af)
  const thresholdsKg = ratios.map((r) => r * bodyweight)
  const ratio = oneRm / bodyweight
  let tierIndex = -1
  for (let i = 0; i < ratios.length; i++) if (ratio >= ratios[i]) tierIndex = i

  // Piecewise-linear percentile between tier anchors.
  let percentile: number
  if (ratio <= 0) percentile = 0
  else if (ratio < ratios[0]) percentile = (ratio / ratios[0]) * TIER_PCT[0]
  else if (ratio >= ratios[4]) {
    const over = (ratio - ratios[4]) / (ratios[4] * 0.25)
    percentile = 95 + 4.9 * (1 - Math.exp(-over * 2))
  } else {
    const i = tierIndex
    const t = (ratio - ratios[i]) / (ratios[i + 1] - ratios[i])
    percentile = TIER_PCT[i] + t * (TIER_PCT[i + 1] - TIER_PCT[i])
  }

  const next = tierIndex + 1 < TIERS.length ? tierIndex + 1 : null
  return {
    ratio,
    tierIndex,
    tier: tierIndex >= 0 ? TIERS[tierIndex] : 'Untrained',
    nextTier: next !== null ? TIERS[next] : null,
    nextTierKg: next !== null ? thresholdsKg[next] : null,
    thresholdsKg,
    percentile: Math.max(0, Math.min(99.9, percentile)),
    competitionP90Kg: COMPETITION_P90[sex][lift] * af * bodyweight,
  }
}

/** DOTS score — the bodyweight-adjusted score used in powerlifting to compare lifters of any size. */
export function dots(totalKg: number, bodyweight: number, sex: Sex): number {
  const c =
    sex === 'male'
      ? [-0.000001093, 0.0007391293, -0.1918759221, 24.0900756, -307.75076]
      : [-0.0000010706, 0.0005158568, -0.1126655495, 13.6175032, -57.96288]
  const bw = Math.min(Math.max(bodyweight, 40), sex === 'male' ? 210 : 150)
  const denom = c[0] * bw ** 4 + c[1] * bw ** 3 + c[2] * bw ** 2 + c[3] * bw + c[4]
  return (totalKg * 500) / denom
}

export function dotsLabel(score: number): string {
  if (score >= 500) return 'World class'
  if (score >= 450) return 'Elite'
  if (score >= 400) return 'National level'
  if (score >= 350) return 'Competitive'
  if (score >= 300) return 'Advanced'
  if (score >= 250) return 'Intermediate'
  if (score >= 180) return 'Novice'
  return 'Beginner'
}

export function ageFromBirthYear(y: number | null): number | null {
  return y ? new Date().getFullYear() - y : null
}
