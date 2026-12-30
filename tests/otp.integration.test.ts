import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
import { db } from '../src/server/db'
import { requestOtp, consumeOtp } from '../src/server/auth/otp'
import { hashToken } from '../src/server/crypto'

vi.mock('../src/server/drivers/email', () => ({
  sendOtpEmail: vi.fn().mockResolvedValue(undefined),
}))

// The integration suite is opt-in and may only run on the disposable CI database.
const enabled = process.env.BRIDGEHIRE_INTEGRATION_DB === 'bridgehire_ci'
describe.skipIf(!enabled)('PostgreSQL OTP safeguards', () => {
  const address = () => `ci-${randomUUID()}@example.invalid`
  beforeAll(async () => {
    const rows = await db.$queryRaw<Array<{ database: string }>>`SELECT current_database()::text AS database`
    if (rows[0]?.database !== 'bridgehire_ci') throw new Error('Wrong integration database')
  })
  afterAll(async () => { await db.$disconnect() })

  it('only creates one OTP for concurrent requests to one email', async () => {
    const email = address()
    const results = await Promise.allSettled(Array.from({ length: 4 }, () => requestOtp(email)))
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect(await db.otpCode.count({ where: { email } })).toBe(1)
  })

  it('enforces a shared request quota across emails for one IP', async () => {
    const ip = '192.0.2.42'
    for (let i = 0; i < 10; i++) await requestOtp(address(), ip)
    await expect(requestOtp(address(), ip)).rejects.toThrow(/Too many verification requests/)
  })

  it('cannot consume a code that expired after verification', async () => {
    const record = await db.otpCode.create({
      data: { email: address(), codeHash: hashToken('123456'), expiresAt: new Date(Date.now() - 1000) },
    })
    await expect(consumeOtp(record.id)).rejects.toThrow(/no longer valid/)
  })

  it('cannot consume a code after the attempt limit was reached', async () => {
    const record = await db.otpCode.create({
      data: { email: address(), codeHash: hashToken('123456'), expiresAt: new Date(Date.now() + 60000), attempts: 5 },
    })
    await expect(consumeOtp(record.id)).rejects.toThrow(/no longer valid/)
  })

  it('allows a valid code to be consumed only once', async () => {
    const record = await db.otpCode.create({
      data: { email: address(), codeHash: hashToken('123456'), expiresAt: new Date(Date.now() + 60000) },
    })
    const results = await Promise.allSettled([consumeOtp(record.id), consumeOtp(record.id)])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
  })
})
