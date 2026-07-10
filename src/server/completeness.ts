/**
 * Profile completeness score (PRD FR-8 / §7 "profile strength meter").
 * Weighted checklist summing to 100, each item paired with an actionable tip.
 */

export interface CompletenessInput {
  fullName?: string | null
  headline?: string | null
  summary?: string | null
  skills: string[]
  experienceYears?: number | null
  currentLocation?: string | null
  preferredLocations: string[]
  expectedCtcMin?: number | null
  expectedCtcMax?: number | null
  noticePeriodDays?: number | null
  hasResume: boolean
  emailVerified: boolean
}

interface Item { weight: number; done: boolean; tip: string }

export function computeCompleteness(p: CompletenessInput): { score: number; tips: string[] } {
  const items: Item[] = [
    { weight: 20, done: p.hasResume, tip: 'Upload your resume — recruiters shortlist resumes 4× faster.' },
    { weight: 15, done: p.skills.length >= 3, tip: 'Add at least 3 skills so jobs can be matched to you.' },
    { weight: 10, done: !!p.headline?.trim(), tip: 'Add a one-line headline (e.g. “React Developer · 4 yrs”).' },
    { weight: 10, done: !!p.summary && p.summary.trim().length >= 50, tip: 'Write a short summary about your experience.' },
    { weight: 10, done: p.experienceYears != null, tip: 'Set your total years of experience.' },
    { weight: 10, done: p.preferredLocations.length > 0, tip: 'Add preferred work locations.' },
    { weight: 10, done: p.expectedCtcMin != null || p.expectedCtcMax != null, tip: 'Add your expected CTC range.' },
    { weight: 5, done: p.noticePeriodDays != null, tip: 'Set your notice period.' },
    { weight: 5, done: !!p.currentLocation?.trim(), tip: 'Add your current city.' },
    { weight: 5, done: p.emailVerified, tip: 'Verify your email to receive status updates.' },
  ]
  const score = items.reduce((sum, i) => sum + (i.done ? i.weight : 0), 0)
  const tips = items.filter((i) => !i.done).map((i) => i.tip).slice(0, 3)
  return { score, tips }
}
