/**
 * Single source of truth for pipeline stages, statuses and their presentation.
 * Status badge colors follow PRD §10 exactly:
 *   New=gray, Screening=blue, Shortlisted=green, Interview=amber,
 *   Offer=purple, Joined=success, Rejected=danger.
 */

export const APP_NAME = 'BridgeHire'
export const TAGLINE = 'Verified Consultancies. Transparent Journeys. Placements That Stick.'
export const CONSENT_VERSION = '2026-07-v1'

export const PIPELINE_STAGES = [
  'NEW',
  'SCREENING',
  'SHORTLISTED',
  'INTERVIEW_SCHEDULED',
  'INTERVIEWED',
  'OFFER_EXTENDED',
  'OFFER_ACCEPTED',
  'JOINED',
] as const

export type PipelineStage = (typeof PIPELINE_STAGES)[number]

export const TERMINAL_STATUSES = ['JOINED', 'REJECTED', 'WITHDRAWN'] as const

export const ALL_STATUSES = [...PIPELINE_STAGES, 'REJECTED', 'WITHDRAWN'] as const
export type AppStatus = (typeof ALL_STATUSES)[number]

/**
 * The journey candidates and recruiters actually follow.
 * Finer statuses (interviewed, offer accepted) stay in the database so history
 * is not rewritten; the product shows six steps plus two outcomes.
 */
export const JOURNEY_STEPS = [
  { id: 'APPLIED', label: 'Applied', statuses: ['NEW'], dropStatus: 'NEW' },
  { id: 'SCREENING', label: 'Screening', statuses: ['SCREENING'], dropStatus: 'SCREENING' },
  { id: 'SHORTLISTED', label: 'Shortlisted', statuses: ['SHORTLISTED'], dropStatus: 'SHORTLISTED' },
  { id: 'INTERVIEW', label: 'Interview', statuses: ['INTERVIEW_SCHEDULED', 'INTERVIEWED'], dropStatus: 'INTERVIEW_SCHEDULED' },
  { id: 'OFFER', label: 'Offer', statuses: ['OFFER_EXTENDED', 'OFFER_ACCEPTED'], dropStatus: 'OFFER_EXTENDED' },
  { id: 'JOINED', label: 'Joined', statuses: ['JOINED'], dropStatus: 'JOINED' },
] as const

export type JourneyId = (typeof JOURNEY_STEPS)[number]['id']

export function journeyIndex(status: string): number {
  return JOURNEY_STEPS.findIndex((step) => (step.statuses as readonly string[]).includes(status))
}

/** Days without a status change before a recruiter is reminded. */
export const STALE_STATUS_DAYS = 5

export const POWERED_BY = { label: 'Powered by XConversionLab', href: 'https://xconversionlab.com' }

interface StatusMeta {
  label: string
  shortLabel: string
  /** badge classes (bg / text / ring) */
  badge: string
  /** solid dot / kanban header accent */
  dot: string
  seekerHint: string
}

export const STATUS_META: Record<AppStatus, StatusMeta> = {
  NEW: {
    label: 'Applied',
    shortLabel: 'Applied',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
    dot: 'bg-slate-400',
    seekerHint: 'Your application has been received and is waiting for review.',
  },
  SCREENING: {
    label: 'Screening',
    shortLabel: 'Screening',
    badge: 'bg-blue-50 text-blue-700 ring-blue-200',
    dot: 'bg-blue-500',
    seekerHint: 'A recruiter is reviewing your profile against the role.',
  },
  SHORTLISTED: {
    label: 'Shortlisted',
    shortLabel: 'Shortlisted',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
    seekerHint: 'You made the shortlist. The consultancy may reach out soon.',
  },
  INTERVIEW_SCHEDULED: {
    label: 'Interview',
    shortLabel: 'Interview',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    dot: 'bg-amber-500',
    seekerHint: 'An interview is planned. The time and place are on this application.',
  },
  INTERVIEWED: {
    label: 'Interviewed',
    shortLabel: 'Interviewed',
    badge: 'bg-orange-50 text-orange-700 ring-orange-200',
    dot: 'bg-orange-500',
    seekerHint: 'Interview done. Awaiting the consultancy’s decision.',
  },
  OFFER_EXTENDED: {
    label: 'Offer extended',
    shortLabel: 'Offer',
    badge: 'bg-violet-50 text-violet-700 ring-violet-200',
    dot: 'bg-violet-500',
    seekerHint: 'An offer is on the table. Review the details carefully.',
  },
  OFFER_ACCEPTED: {
    label: 'Offer accepted',
    shortLabel: 'Accepted',
    badge: 'bg-purple-50 text-purple-800 ring-purple-200',
    dot: 'bg-purple-600',
    seekerHint: 'Offer accepted — joining formalities in progress.',
  },
  JOINED: {
    label: 'Joined',
    shortLabel: 'Joined',
    badge: 'bg-emerald-600 text-white ring-emerald-600',
    dot: 'bg-emerald-600',
    seekerHint: 'Congratulations on the new role! 🎉',
  },
  REJECTED: {
    label: 'Not selected',
    shortLabel: 'Rejected',
    badge: 'bg-red-50 text-red-700 ring-red-200',
    dot: 'bg-red-500',
    seekerHint: 'This one didn’t work out — your profile stays active for other roles.',
  },
  WITHDRAWN: {
    label: 'Withdrawn',
    shortLabel: 'Withdrawn',
    badge: 'bg-slate-100 text-slate-500 ring-slate-200',
    dot: 'bg-slate-300',
    seekerHint: 'You withdrew this application.',
  },
}

export const REJECTION_REASONS = [
  { value: 'OVERQUALIFIED', label: 'Overqualified' },
  { value: 'UNDERQUALIFIED', label: 'Experience / skills below requirement' },
  { value: 'SALARY_MISMATCH', label: 'Salary expectation mismatch' },
  { value: 'LOCATION_MISMATCH', label: 'Location mismatch' },
  { value: 'NO_RESPONSE', label: 'Candidate not responding' },
  { value: 'BETTER_OFFER', label: 'Candidate took another offer' },
  { value: 'POSITION_FILLED', label: 'Position filled' },
  { value: 'NOT_A_FIT', label: 'Not a fit for this role' },
  { value: 'OTHER', label: 'Other' },
] as const

export const JOB_TYPES = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'CONTRACT_TO_HIRE', label: 'Contract-to-hire' },
  { value: 'INTERNSHIP', label: 'Internship' },
] as const

export const KYC_DOC_TYPES = [
  { value: 'GST_CERTIFICATE', label: 'GST certificate' },
  { value: 'PAN_CARD', label: 'Company PAN' },
  { value: 'BUSINESS_LICENSE', label: 'Business license' },
  { value: 'ADDRESS_PROOF', label: 'Address proof' },
  { value: 'OTHER', label: 'Other document' },
] as const

/** Notification event catalogue with sensible channel defaults (PRD §16). */
export const NOTIFICATION_CATALOG = [
  { type: 'APPLICATION_CONFIRMED', label: 'Application confirmed', audience: 'seeker', defaults: { inApp: true, email: true } },
  { type: 'STATUS_CHANGED', label: 'Application status changes', audience: 'seeker', defaults: { inApp: true, email: true } },
  { type: 'JOB_CLOSED', label: 'A job you applied to closes', audience: 'seeker', defaults: { inApp: true, email: false } },
  { type: 'NEW_APPLICATION', label: 'New application on your jobs', audience: 'consultancy', defaults: { inApp: true, email: true } },
  { type: 'CANDIDATE_WITHDRAWN', label: 'Candidate withdraws', audience: 'consultancy', defaults: { inApp: true, email: false } },
  { type: 'JOB_EXPIRING', label: 'Job nearing expiry', audience: 'consultancy', defaults: { inApp: true, email: false } },
  { type: 'VERIFICATION_APPROVED', label: 'Verification updates', audience: 'consultancy', defaults: { inApp: true, email: true } },
  { type: 'TEAM_INVITE', label: 'Team invitations', audience: 'consultancy', defaults: { inApp: true, email: true } },
  { type: 'SYSTEM', label: 'Platform announcements', audience: 'all', defaults: { inApp: true, email: false } },
] as const

export const RESPONSE_TIMELINE_COPY =
  'Verified consultancies typically respond within 3–5 working days.'

/** Common skill vocabulary used for parsing heuristics + suggestions. */
export const SKILL_VOCABULARY = [
  'JavaScript','TypeScript','React','Next.js','Node.js','Express','Angular','Vue',
  'HTML','CSS','Tailwind','Redux','GraphQL','REST','Java','Spring','Spring Boot',
  'Python','Django','Flask','FastAPI','C#','.NET','C++','Go','Rust','PHP','Laravel',
  'Ruby','Rails','Kotlin','Swift','Flutter','React Native','Android','iOS',
  'SQL','MySQL','PostgreSQL','MongoDB','Redis','Oracle','Elasticsearch','Kafka',
  'AWS','Azure','GCP','Docker','Kubernetes','Terraform','Jenkins','CI/CD','Git','Linux',
  'Machine Learning','Deep Learning','NLP','Data Science','Pandas','NumPy','TensorFlow','PyTorch',
  'Power BI','Tableau','Excel','SAP','Salesforce','ServiceNow','Selenium','Cypress','Playwright',
  'Manual Testing','Automation Testing','API Testing','JIRA','Agile','Scrum',
  'Accounting','Tally','GST','Payroll','Recruitment','Talent Acquisition','HR Operations',
  'Sales','Business Development','Digital Marketing','SEO','Content Writing','Customer Support',
  'AutoCAD','SolidWorks','CNC','Quality Control','Lean Manufacturing','Six Sigma','PLC','SCADA',
  'Banking Operations','KYC','AML','Credit Analysis','Underwriting','Insurance','Finance','Equity Research',
  'Communication','Team Leadership','Project Management','Stakeholder Management',
] as const
