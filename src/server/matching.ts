/**
 * Match score (PRD §7 seeker journey "match indicators", §18 applications.match_score):
 * transparent weighted skill overlap — must-have skills count double, plus a
 * small experience-fit component. Deliberately explainable (no black box):
 *   score = 70 * (2*mustHits + goodHits) / (2*mustTotal + goodTotal) + 30 * expFit
 */

const norm = (s: string) => s.trim().toLowerCase().replace(/[.\s_-]+/g, '')

export interface MatchInput {
  seekerSkills: string[]
  seekerExpYears: number
  mustSkills: string[]
  goodSkills: string[]
  minExpYears: number
  maxExpYears?: number | null
}

export interface MatchResult {
  score: number
  matchedMust: string[]
  matchedGood: string[]
  missingMust: string[]
}

export function computeMatch(input: MatchInput): MatchResult {
  const seekerSet = new Set(input.seekerSkills.map(norm))
  const matchedMust = input.mustSkills.filter((s) => seekerSet.has(norm(s)))
  const matchedGood = input.goodSkills.filter((s) => seekerSet.has(norm(s)))
  const missingMust = input.mustSkills.filter((s) => !seekerSet.has(norm(s)))

  const denom = 2 * input.mustSkills.length + input.goodSkills.length
  const skillComponent = denom === 0 ? 1 : (2 * matchedMust.length + matchedGood.length) / denom

  let expFit = 1
  const exp = input.seekerExpYears
  if (exp < input.minExpYears) {
    const gap = input.minExpYears - exp
    expFit = Math.max(0, 1 - gap / Math.max(input.minExpYears, 1))
  } else if (input.maxExpYears != null && exp > input.maxExpYears) {
    const over = exp - input.maxExpYears
    expFit = Math.max(0.4, 1 - over / 10) // overqualification is a softer penalty
  }

  const score = Math.round(100 * (0.7 * skillComponent + 0.3 * expFit))
  return { score: Math.max(0, Math.min(100, score)), matchedMust, matchedGood, missingMust }
}
