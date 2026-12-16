import { z } from 'zod'

// ── Primitives ───────────────────────────────────────────────────────────────

/** Indian mobile in E.164 (+91XXXXXXXXXX). Accepts "9198…", "098…", "98…" and normalizes. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .transform((v) => {
    if (v.startsWith('+91')) return v
    if (v.startsWith('91') && v.length === 12) return `+${v}`
    if (v.startsWith('0') && v.length === 11) return `+91${v.slice(1)}`
    if (v.length === 10) return `+91${v}`
    return v
  })
  .pipe(z.string().regex(/^\+91[6-9]\d{9}$/, 'Enter a valid Indian mobile number'))

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address')

export const passwordSchema = z
  .string()
  .min(8, 'At least 8 characters')
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/[0-9]/, 'Include a number')

export const uuidSchema = z.string().uuid()

const skillList = z
  .array(z.string().trim().min(1).max(40))
  .max(40, 'Too many skills')
  .transform((arr) => Array.from(new Set(arr.map((s) => s.trim()).filter(Boolean))))

// ── Auth ────────────────────────────────────────────────────────────────────

export const otpRequestSchema = z.object({
  email: emailSchema,
})

export const otpVerifySchema = z.object({
  email: emailSchema,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  // Required only when the email is new (account creation)
  role: z.enum(['SEEKER', 'CONSULTANCY']).optional(),
  fullName: z.string().trim().min(2).max(80).optional(),
  consents: z
    .object({
      termsPrivacy: z.literal(true, { errorMap: () => ({ message: 'You must accept the terms to continue' }) }),
      processingMatching: z.literal(true, { errorMap: () => ({ message: 'Consent to profile processing is required' }) }),
      notificationsEmail: z.boolean().default(true),
    })
    .optional(),
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
})

export const passwordResetRequestSchema = z.object({
  email: emailSchema,
})

export const passwordResetSchema = z.object({
  token: z.string().trim().min(20).max(200),
  password: passwordSchema,
})

export const passwordChangeSchema = z.object({
  currentPassword: z.string().max(200).optional(),
  password: passwordSchema,
})

export const interviewSchema = z.object({
  scheduledAt: z.coerce.date(),
  mode: z.enum(['VIDEO', 'PHONE', 'IN_PERSON']),
  detail: z.string().trim().max(300).optional().or(z.literal('')),
  note: z.string().trim().max(500).optional().or(z.literal('')),
})

export const savedJobSchema = z.object({
  jobId: uuidSchema,
})

export const subscriptionConfigSchema = z.object({
  plans: z.array(z.object({
    tier: z.enum(['FREE', 'GROWTH', 'ENTERPRISE']),
    name: z.string().trim().min(2).max(40),
    jobLimit: z.number().int().positive().max(10000).nullable(),
    seatLimit: z.number().int().positive().max(1000).nullable(),
    highlights: z.array(z.string().trim().min(1).max(80)).max(6),
  })).length(3),
})

export const moderateJobSchema = z.object({
  action: z.enum(['pause', 'reopen', 'close']),
})

export const registerEmailSchema = z.object({
  role: z.enum(['SEEKER', 'CONSULTANCY']),
  fullName: z.string().trim().min(2, 'Enter your name').max(80),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  consents: z.object({
    termsPrivacy: z.literal(true, { errorMap: () => ({ message: 'You must accept the terms to continue' }) }),
    processingMatching: z.literal(true, { errorMap: () => ({ message: 'Consent to profile processing is required' }) }),
    notificationsEmail: z.boolean().default(true),
  }),
})

// ── Seeker profile ──────────────────────────────────────────────────────────

export const seekerProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(80),
  headline: z.string().trim().max(120).optional().or(z.literal('')),
  summary: z.string().trim().max(2000).optional().or(z.literal('')),
  skills: skillList,
  experienceYears: z.coerce.number().int().min(0).max(45),
  currentLocation: z.string().trim().max(80).optional().or(z.literal('')),
  preferredLocations: z.array(z.string().trim().min(1).max(80)).max(8),
  expectedCtcMin: z.coerce.number().int().min(0).max(100000000).optional().nullable(),
  expectedCtcMax: z.coerce.number().int().min(0).max(100000000).optional().nullable(),
  currentCtc: z.coerce.number().int().min(0).max(100000000).optional().nullable(),
  noticePeriodDays: z.coerce.number().int().min(0).max(365).optional().nullable(),
})
.refine(
  (d) => d.expectedCtcMin == null || d.expectedCtcMax == null || d.expectedCtcMax >= d.expectedCtcMin,
  { message: 'Max expected CTC must be ≥ min', path: ['expectedCtcMax'] },
)

export const privacySettingsSchema = z.object({
  poolOptIn: z.boolean(),
})

// ── Consultancy org ─────────────────────────────────────────────────────────

export const orgCreateSchema = z.object({
  name: z.string().trim().min(2, 'Enter the consultancy name').max(100),
  description: z.string().trim().max(1500).optional().or(z.literal('')),
  website: z.string().trim().url('Enter a valid URL').optional().or(z.literal('')),
  gstNumber: z.string().trim().max(20).optional().or(z.literal('')),
  panNumber: z.string().trim().max(15).optional().or(z.literal('')),
  licenseNumber: z.string().trim().max(40).optional().or(z.literal('')),
  addressLine: z.string().trim().max(160).optional().or(z.literal('')),
  city: z.string().trim().min(2, 'City is required').max(60),
  state: z.string().trim().min(2, 'State is required').max(60),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a 6-digit PIN code')
    .optional()
    .or(z.literal('')),
})

export const orgUpdateSchema = orgCreateSchema.partial()

export const inviteSchema = z.object({
  email: emailSchema,
  orgRole: z.enum(['OWNER', 'RECRUITER']).default('RECRUITER'),
})

export const acceptInviteSchema = z.object({
  token: z.string().min(10),
  fullName: z.string().trim().min(2).max(80),
  phone: phoneSchema,
  password: passwordSchema,
})

// ── Jobs ────────────────────────────────────────────────────────────────────

export const jobUpsertSchema = z
  .object({
    title: z.string().trim().min(4, 'Give the role a clear title').max(120),
    description: z.string().trim().min(40, 'Describe the role in at least a few sentences').max(12000),
    mustSkills: skillList.refine((s) => s.length >= 1, 'Add at least one must-have skill'),
    goodSkills: skillList,
    minExpYears: z.coerce.number().int().min(0).max(45),
    maxExpYears: z.coerce.number().int().min(0).max(50).optional().nullable(),
    education: z.string().trim().max(160).optional().or(z.literal('')),
    jobType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'CONTRACT_TO_HIRE', 'INTERNSHIP']),
    locations: z.array(z.string().trim().min(2).max(80)).min(1, 'Add at least one location').max(6),
    salaryDisclosed: z.boolean(),
    salaryMin: z.coerce.number().int().min(0).max(1000000000).optional().nullable(),
    salaryMax: z.coerce.number().int().min(0).max(1000000000).optional().nullable(),
    clientContext: z.string().trim().max(2000).optional().or(z.literal('')),
    expiresAt: z.coerce.date().optional().nullable(),
    status: z.enum(['DRAFT', 'OPEN']).default('OPEN'),
  })
  .refine((d) => d.maxExpYears == null || d.maxExpYears >= d.minExpYears, {
    message: 'Max experience must be ≥ min',
    path: ['maxExpYears'],
  })
  .refine((d) => !d.salaryDisclosed || d.salaryMin != null || d.salaryMax != null, {
    message: 'Provide a salary range or mark it undisclosed',
    path: ['salaryMin'],
  })
  .refine((d) => d.salaryMin == null || d.salaryMax == null || d.salaryMax >= d.salaryMin, {
    message: 'Max salary must be ≥ min',
    path: ['salaryMax'],
  })

export const jobSearchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  location: z.string().trim().max(80).optional(),
  expMax: z.coerce.number().int().min(0).max(50).optional(), // seeker's experience — jobs whose minExp fits
  skills: z.union([z.string(), z.array(z.string())]).optional(),
  salaryMin: z.coerce.number().int().min(0).optional(),
  jobType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'CONTRACT_TO_HIRE', 'INTERNSHIP']).optional(),
  org: z.string().trim().max(80).optional(),
  sort: z.enum(['recent', 'salary', 'match']).default('recent'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  excludeApplied: z.enum(['true', 'false']).optional(),
})

// ── Applications ────────────────────────────────────────────────────────────

export const applySchema = z.object({
  jobId: uuidSchema,
  seekerNote: z.string().trim().max(1000).optional().or(z.literal('')),
  expectedCtc: z.coerce.number().int().min(0).max(100000000).optional().nullable(),
})

const statusChangeBase = z.object({
    status: z.enum([
      'SCREENING',
      'SHORTLISTED',
      'INTERVIEW_SCHEDULED',
      'INTERVIEWED',
      'OFFER_EXTENDED',
      'OFFER_ACCEPTED',
      'JOINED',
      'REJECTED',
    ]),
    note: z.string().trim().max(1000).optional().or(z.literal('')),
    rejectionReason: z
      .enum([
        'OVERQUALIFIED',
        'UNDERQUALIFIED',
        'SALARY_MISMATCH',
        'LOCATION_MISMATCH',
        'NO_RESPONSE',
        'BETTER_OFFER',
        'POSITION_FILLED',
        'NOT_A_FIT',
        'OTHER',
      ])
      .optional(),
    expectedVersion: z.number().int().optional(), // optimistic concurrency (PRD §23)
  })

/**
 * Status-change payload. Accepts both `status`/`expectedVersion` and the
 * client aliases `toStatus`/`version` so the kanban + drawer contract is
 * stable regardless of caller.
 */
export const statusChangeSchema = z.preprocess(
  (raw) => {
    if (raw && typeof raw === 'object') {
      const o = raw as Record<string, unknown>
      return {
        ...o,
        status: o.status ?? o.toStatus,
        expectedVersion: o.expectedVersion ?? o.version,
      }
    }
    return raw
  },
  statusChangeBase.refine((d) => d.status !== 'REJECTED' || !!d.rejectionReason, {
    message: 'A rejection reason is required',
    path: ['rejectionReason'],
  }),
)

export const noteSchema = z.object({
  body: z.string().trim().min(1, 'Write a note').max(2000),
})

export const withdrawSchema = z.object({
  reason: z.string().trim().max(500).optional().or(z.literal('')),
})

export const bulkActionSchema = z.object({
  applicationIds: z.array(uuidSchema).min(1).max(100),
  action: z.enum(['move', 'tag']),
  status: statusChangeBase.shape.status.optional(),
  rejectionReason: statusChangeBase.shape.rejectionReason,
  tag: z.string().trim().min(1).max(30).optional(),
})

export const talentSearchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  skills: z.union([z.string(), z.array(z.string())]).optional(),
  expMin: z.coerce.number().int().min(0).optional(),
  expMax: z.coerce.number().int().min(0).optional(),
  location: z.string().trim().max(80).optional(),
  noticeMaxDays: z.coerce.number().int().min(0).optional(),
  scope: z.enum(['applied', 'pool', 'all']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

// ── Notifications ───────────────────────────────────────────────────────────

export const notificationPrefsSchema = z.record(
  z.string(),
  z.object({ inApp: z.boolean(), email: z.boolean() }),
)

// ── Admin ───────────────────────────────────────────────────────────────────

export const verifyOrgSchema = z.object({
  decision: z.enum(['VERIFIED', 'REJECTED', 'SUSPENDED']),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
})

export const flagJobSchema = z.object({
  reason: z.enum(['SPAM', 'FAKE', 'MISLEADING', 'INAPPROPRIATE', 'OTHER']),
  note: z.string().trim().max(500).optional().or(z.literal('')),
})

export type JobUpsertInput = z.infer<typeof jobUpsertSchema>
export type SeekerProfileInput = z.infer<typeof seekerProfileSchema>
export type OrgCreateInput = z.infer<typeof orgCreateSchema>
