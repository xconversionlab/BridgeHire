import { z } from 'zod'

/**
 * Typed, validated environment. Fails fast on boot with a clear message
 * rather than surfacing as a confusing runtime error later. (PRD §21 secrets)
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  SESSION_SECRET: z.string().min(16, 'SESSION_SECRET must be at least 16 chars'),
  /** base64-encoded 32-byte key for AES-256-GCM field encryption */
  APP_ENCRYPTION_KEY: z.string().min(16),

  EMAIL_DRIVER: z.enum(['console', 'resend']).default('console'),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('BridgeHire <notifications@bridgehire.in>'),

  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  LOCAL_STORAGE_DIR: z.string().default('.data/uploads'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('ap-south-1'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  /** Optional LLM-assisted resume parsing (PRD §17 allows rule-based or lightweight LLM). */
  ANTHROPIC_API_KEY: z.string().optional(),

  /** Dev/demo convenience: accept DEV_OTP_CODE when console email driver is used. */
  ALLOW_DEV_OTP: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  DEV_OTP_CODE: z.string().regex(/^\d{6}$/).default('000000'),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
  throw new Error(`Invalid environment configuration:\n${issues}`)
}

export const env = parsed.data
export const isProd = env.NODE_ENV === 'production'

// A universal development OTP would bypass email ownership verification.
// Fail closed rather than relying on deployment operators to remember this flag.
if (isProd && env.ALLOW_DEV_OTP) {
  throw new Error('ALLOW_DEV_OTP must be disabled in production')
}

const PLACEHOLDER_SECRETS = new Set([
  'CHANGE_ME_openssl_rand_base64_32',
  'changeme',
  'secret',
  'password',
])

if (isProd) {
  if (PLACEHOLDER_SECRETS.has(env.SESSION_SECRET) || env.SESSION_SECRET.length < 32) {
    throw new Error('SESSION_SECRET must be a unique value of at least 32 characters in production')
  }
  const keyBytes = Buffer.from(env.APP_ENCRYPTION_KEY, 'base64')
  if (PLACEHOLDER_SECRETS.has(env.APP_ENCRYPTION_KEY) || keyBytes.length !== 32) {
    throw new Error('APP_ENCRYPTION_KEY must be a fresh base64-encoded 32-byte key in production')
  }
  if (env.EMAIL_DRIVER !== 'resend' || !env.RESEND_API_KEY) {
    throw new Error('Production email requires EMAIL_DRIVER=resend and RESEND_API_KEY')
  }
}

// Vercel's filesystem is ephemeral. A public production release must never
// accept resumes or KYC documents without durable, authenticated storage.
// Keep local production-shaped smoke tests and protected previews usable.
if (process.env.VERCEL_ENV === 'production') {
  if (!isProd) throw new Error('Vercel production requires NODE_ENV=production')
  if (env.STORAGE_DRIVER !== 's3') {
    throw new Error('Vercel production requires STORAGE_DRIVER=s3')
  }
  if (![env.S3_BUCKET, env.S3_REGION, env.S3_ACCESS_KEY_ID, env.S3_SECRET_ACCESS_KEY]
      .every((value) => typeof value === 'string' && value.trim().length > 0)) {
    throw new Error('Vercel production requires S3 bucket, region and credentials')
  }
  if (env.S3_ENDPOINT) {
    let endpoint: URL
    try {
      endpoint = new URL(env.S3_ENDPOINT)
    } catch {
      throw new Error('S3_ENDPOINT must be a valid HTTPS URL')
    }
    if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) {
      throw new Error('S3_ENDPOINT must be an HTTPS URL without embedded credentials')
    }
  }
}
