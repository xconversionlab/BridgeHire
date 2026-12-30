import 'dotenv/config'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { db } from '../src/server/db'

/**
 * Operator-only command. Never expose this as an API or run it during builds.
 * The mailbox owner must complete ordinary email OTP verification to sign in.
 */
async function main() {
  if (process.env.NODE_ENV !== 'production' ||
      process.env.BRIDGEHIRE_BOOTSTRAP_CONFIRM !== 'CREATE_FIRST_ADMIN') {
    throw new Error('Explicit production bootstrap confirmation is required.')
  }
  const email = z.string().trim().toLowerCase().email().parse(process.env.BRIDGEHIRE_ADMIN_EMAIL)
  const fullName = z.string().trim().min(2).max(100).parse(process.env.BRIDGEHIRE_ADMIN_NAME)
  await db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ database: string }>>`SELECT current_database()::text AS database`
    if (rows[0]?.database !== 'bridgehire_live') {
      throw new Error('Refusing to bootstrap outside bridgehire_live.')
    }
    if (await tx.user.count({ where: { role: 'ADMIN' } })) {
      throw new Error('An administrator already exists; bootstrap is disabled.')
    }
    if (await tx.user.findUnique({ where: { email } })) {
      throw new Error('This address already belongs to an account; no account was promoted.')
    }
    const user = await tx.user.create({
      data: { email, fullName, role: 'ADMIN', isEmailVerified: false, passwordHash: null, notificationPrefs: {} },
      select: { id: true },
    })
    await tx.auditLog.create({
      data: { action: 'admin.bootstrap', entityType: 'user', entityId: user.id,
        newValue: { role: 'ADMIN', emailVerified: false } },
    })
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  console.log('First administrator created. Complete email OTP sign-in to verify ownership.')
}

main().catch(() => {
  console.error('Admin bootstrap failed. Check target database, confirmation, email, and existing admin state.')
  process.exitCode = 1
}).finally(async () => { await db.$disconnect() })
