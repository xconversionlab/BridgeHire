/**
 * Deterministic job-description draft. No model, no network.
 * Optional model assist can wrap this later; the form must work without a key.
 */

const TYPE_LABEL: Record<string, string> = {
  FULL_TIME: 'full-time',
  PART_TIME: 'part-time',
  CONTRACT: 'contract',
  CONTRACT_TO_HIRE: 'contract-to-hire',
  INTERNSHIP: 'internship',
}

export function draftJobDescription(input: {
  title: string
  mustSkills: string[]
  locations: string[]
  minExpYears?: number | string
  jobType?: string
}): string {
  const title = input.title.trim() || 'this role'
  const kind = TYPE_LABEL[input.jobType ?? ''] ?? 'full-time'
  const places = input.locations.filter(Boolean)
  const where = places.length > 0 ? places.join(', ') : 'the locations listed'
  const years = Number(input.minExpYears || 0)
  const exp = years > 0 ? `about ${years} year${years === 1 ? '' : 's'} of relevant experience` : 'relevant experience for the level of the role'
  const skills = input.mustSkills.filter(Boolean)
  const skillLine = skills.length > 0 ? skills.join(', ') : 'the skills named on this posting'

  return [
    `We are hiring a ${title} on a ${kind} basis, based in ${where}.`,
    '',
    'What you will do',
    `- Own day-to-day work for ${title} and keep candidates and hiring managers informed.`,
    '- Collaborate with the consultancy team so every applicant knows where they stand.',
    '- Represent the role honestly, including requirements, location, and compensation when it is disclosed.',
    '',
    'What we are looking for',
    `- ${exp.charAt(0).toUpperCase()}${exp.slice(1)}.`,
    `- Working knowledge of ${skillLine}.`,
    '',
    'How hiring works on BridgeHire',
    'Applications are tracked from Applied through to Joined. The consultancy updates status as the process moves, and rejection or withdrawal is recorded separately.',
    '',
    'Edit this draft so it describes the real role. Do not add requirements you will not assess.',
  ].join('\n')
}
