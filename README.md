# BridgeHire

**Verified Consultancies. Transparent Journeys. Placements That Stick.**

An India-first marketplace + lightweight ATS connecting verified job consultancies with job seekers. Built to the BridgeHire PRD & Technical Specification: OTP-first auth, admin-reviewed KYC verification, resume parsing, verified-only job search, a drag-and-drop hiring pipeline with a shared status ledger, notifications, analytics, and DPDP-aligned privacy controls.

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router) + React 19 + TypeScript (strict) |
| Database | PostgreSQL 16 + Prisma 6 (driver-adapter/`pg`) |
| Styling | Tailwind CSS v3 + hand-written shadcn-style UI kit (Radix primitives) |
| Charts / DnD | Recharts · @hello-pangea/dnd |
| Auth | Email-OTP primary + email/password secondary, DB-backed revocable sessions |
| Files | Local disk (dev) or any S3-compatible store — resumes/KYC served only via authorized API routes |
| Email | Console (dev) → Resend for transactional email |

## Quick start

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env        # then set DATABASE_URL, SESSION_SECRET, APP_ENCRYPTION_KEY

# 3. Database
npx prisma generate
npx prisma migrate deploy    # applies prisma/migrations
npm run db:seed              # demo data + credentials printed to console

# 4. Run
npm run dev                  # http://localhost:3000
```

### Demo credentials (after seeding)

All accounts share password **`Bridge@123`** (or `SEED_PASSWORD`), and every email accepts the dev OTP **`000000`** while `ALLOW_DEV_OTP=true`.

| Role | Email |
|---|---|---|
| Admin | admin@bridgehire.in |
| Consultancy owner (verified) | rahul@apextalent.in |
| Consultancy owner (verified) | priya@bluebridge.in |
| Consultancy owner (pending) | vikram@northstar.in |
| Seeker | arjun.k@example.com |
| Seeker | divya.s@example.com |

Six more seekers live in `prisma/seed.ts`.

## What's inside

- **Seeker app** — resume upload + parse → editable profile with strength meter, verified-only job search with skill/location/salary filters and match scores, one-tap apply with duplicate prevention, saved jobs, **live journey view (StageTrack)** per application, interview details, placement confirmation, withdraw, notification prefs, talent-pool opt-in, optional password, DPDP data export & account deletion.
- **Consultancy app** — KYC upload → admin verification gate (identity changes return a verified firm to review), job posting with a draft description and same-org duplicate blocking, **drag-and-drop kanban pipeline** with optimistic concurrency & undo, candidate drawer (profile, match breakdown, resume, private notes, tags, interview, history), triage inbox, talent search (applicants + opt-in pool only), stale-application reminders, analytics that hide conversion rate until there are 10 applications, CSV export, team invites (owner/recruiter roles).
- **Admin app** — verification queue with decrypted-identifier review, approval, rejection and suspension, platform stats, user search & suspension, job moderation, flagged-job review, subscription plan copy (billing stays off), audit-log browser.
- **Cross-cutting** — email OTP is the only way to create an account; password is optional and recoverable; role-based access control; tenant isolation on every org query; suspended consultancies cannot operate; immutable stage-event history; in-app + email notifications; audit logging; AES-256-GCM encryption of KYC identifiers; upload magic-byte checks; rate limiting; security headers/CSP.

## Verification story

Checked on this revision:

- `npm run typecheck` — strict TypeScript, clean.
- `npm run build` — Next.js 15.5.20 production build, clean (102 routes in the build manifest). The build runs with `NODE_ENV=production`, so the process must already have a real `SESSION_SECRET` (32+ characters), a 32-byte `APP_ENCRYPTION_KEY`, `EMAIL_DRIVER=resend` and `RESEND_API_KEY`. Missing or placeholder values fail the build on purpose.
- `npm test` — 40 vitest tests: matching, completeness, crypto, rate limiting, validation, query-filter composition, duplicate detection, file signatures, journey mapping, and the deterministic job-description draft.

`npm run smoke` was **not** re-run for this revision. It needs a local Postgres, reseeds that database, and boots `next start`. Do not treat an older smoke result as coverage of these changes.

See `BUILD_STATUS.md` for what is still unverified.

## Deployment (Vercel + Neon/Supabase)

1. Create a Postgres database (Neon, Supabase, RDS…). Grab the connection string.
2. Push this repo to GitHub → import into Vercel.
3. Set env vars from `.env.example`. Production boot refuses to start unless all of these hold:
   - `DATABASE_URL`
   - `SESSION_SECRET` — unique, at least 32 characters, not the example placeholder
   - `APP_ENCRYPTION_KEY` — `openssl rand -base64 32`, decoded length exactly 32 bytes
   - `EMAIL_DRIVER=resend` and a real `RESEND_API_KEY`
   - `EMAIL_FROM` on a domain verified in Resend
   - `APP_URL=https://yourdomain`
   - `ALLOW_DEV_OTP` unset or `false` (any `true` value aborts production)
   - `STORAGE_DRIVER=s3` plus bucket credentials when you leave the local disk driver
4. Run migrations once against prod: `DATABASE_URL=... npx prisma migrate deploy`
5. Create the first admin directly in the database. `npm run db:seed` deletes every row and only runs when `DATABASE_URL` points at `localhost` / `127.0.0.1` / `::1`.

Vercel's build command is `npm run build`. `prisma generate` must run before it (the client uses the WASM query compiler — no native engine download needed at runtime). The same production secrets required at boot are required at build time, because environment validation runs when server modules load.

## Project layout

```
prisma/            schema, hand-written initial migration, seed
src/lib/           shared constants, zod validation, api client, utils
src/server/        env, db, crypto, guards, drivers, services (all business logic)
src/app/api/       thin route handlers (parse → guard → service → envelope)
src/app/           landing, auth, /seeker, /consultancy, /admin
src/components/    ui kit, brand (StageTrack, badges), jobs, pipeline, layout
scripts/           smoke.ts (E2E), run-smoke.sh (orchestrator)
tests/             vitest unit tests
docs/DECISIONS.md  every engineering decision + rationale
```
