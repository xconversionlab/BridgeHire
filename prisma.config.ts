// Prisma configuration (Prisma 6.19+ config file).
// The client is generated with engineType = "client" (WASM query compiler +
// driver adapter) — no native Rust binaries needed at runtime, which keeps
// serverless deploys lean. Migrations use the standard schema engine.
import 'dotenv/config'
import path from 'node:path'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
})
