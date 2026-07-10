import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { env, isProd } from './env'

/**
 * Prisma client singleton using the pg driver adapter + WASM query compiler
 * (engineType = "client"): no native engine binaries, fast cold starts on
 * serverless, one connection pool per process.
 */
const createClient = () =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
    log: isProd ? ['error'] : ['error', 'warn'],
  })

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const db = globalForPrisma.prisma ?? createClient()

if (!isProd) globalForPrisma.prisma = db
