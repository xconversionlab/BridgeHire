import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('Vercel production storage configuration', () => {
  beforeEach(() => {
    vi.resetModules()
    const values = {
      NODE_ENV: 'production',
      VERCEL_ENV: 'production',
      DATABASE_URL: 'postgresql://local.invalid/bridgehire',
      APP_URL: 'https://bridgehire.example',
      SESSION_SECRET: 'test-only-session-secret-longer-than-32-chars',
      APP_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
      EMAIL_DRIVER: 'resend',
      RESEND_API_KEY: 'test-not-a-live-key',
      ALLOW_DEV_OTP: 'false',
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'test-bucket',
      S3_REGION: 'auto',
      S3_ACCESS_KEY_ID: 'test-key',
      S3_SECRET_ACCESS_KEY: 'test-secret',
      S3_ENDPOINT: 'https://storage.example',
    }
    for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('accepts complete durable storage configuration', async () => {
    await expect(import('../src/server/env')).resolves.toMatchObject({ isProd: true })
  })

  it('rejects ephemeral production storage', async () => {
    vi.stubEnv('STORAGE_DRIVER', 'local')
    await expect(import('../src/server/env')).rejects.toThrow('STORAGE_DRIVER=s3')
  })

  it('rejects missing object storage credentials', async () => {
    vi.stubEnv('S3_SECRET_ACCESS_KEY', '')
    await expect(import('../src/server/env')).rejects.toThrow('S3 bucket, region and credentials')
  })

  it('rejects insecure object storage endpoints', async () => {
    vi.stubEnv('S3_ENDPOINT', 'http://storage.example')
    await expect(import('../src/server/env')).rejects.toThrow('HTTPS URL')
  })

  it('rejects non-production NODE_ENV on Vercel production', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    await expect(import('../src/server/env')).rejects.toThrow('NODE_ENV=production')
  })

  it('preserves local production-shaped smoke tests', async () => {
    vi.stubEnv('VERCEL_ENV', undefined)
    vi.stubEnv('STORAGE_DRIVER', 'local')
    await expect(import('../src/server/env')).resolves.toMatchObject({ isProd: true })
  })
})
