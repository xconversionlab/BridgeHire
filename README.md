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
| Auth | Phone-OTP primary + email/password secondary, DB-backed revocable sessions |
| Files | Local disk (dev) or any S3-compatible store — resumes/KYC served only via authorized API routes |
| Email / SMS | Console (dev) → Resend / MSG91 via env-switched drivers |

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

All accounts share password **`Bridge@123`** (or `SEED_PASSWORD`), and every phone accepts the dev OTP **`000000`** while `ALLOW_DEV_OTP=true`.

| Role | Email | Phone |
|---|---|---|
| Admin | admin@bridgehire.in | +919000000001 |
| Consultancy owner (verified) | rahul@apextalent.in | +919000000010 |
| Consultancy owner (verified) | priya@bluebridge.in | +919000000020 |
| Consultancy owner (pending) | vikram@northstar.in | +919000000030 |
| Seeker | arjun.k@example.com | +919100000001 |
| Seeker | divya.s@example.com | +919100000002 |

Six more seekers live in `prisma/seed.ts`.

## What's inside

- **Seeker app** — resume upload + parse → editable profile with strength meter, verified-only job search with skill/location/salary filters and match scores, one-tap apply with duplicate prevention, **live journey view (StageTrack)** per application, withdraw, notification prefs, talent-pool opt-in, DPDP data export & account deletion.
- **Consultancy app** — KYC upload → admin verification gate, job posting (draft/open/close/filled), **drag-and-drop kanban pipeline** with optimistic concurrency & undo, candidate drawer (profile, match breakdown, resume, private notes, tags, history), triage inbox, talent search (applicants + opt-in pool), analytics (funnel, stage velocity, trends, rejection breakdown, recruiter activity), CSV export, team invites (owner/recruiter roles).
- **Admin app** — verification queue with decrypted-identifier review + KYC document viewing, platform stats, user search & suspension, flagged-job moderation, audit-log browser.
- **Cross-cutting** — role-based access control, tenant isolation on every org query, immutable stage-event history, in-app (30s polling) + email notifications with per-type prefs, audit logging of sensitive actions, AES-256-GCM encryption of KYC identifiers, rate limiting, security headers/CSP.

## Verification story

- `npm run typecheck` — strict TypeScript, clean.
- `npm run build` — production build, clean (62 routes).
- `npm test` — 29 unit tests over matching, completeness, crypto, rate limiting, and validation rules.
- `npm run smoke` — reseeds, boots the production server, and runs a 39-assertion HTTP end-to-end suite: OTP login for all three roles, search → apply → duplicate-409, pipeline stage moves with `STALE_UPDATE` conflict handling, rejection-reason enforcement, notes, analytics, talent search, team, job creation, admin verification with **decrypted** KYC review, audit logs, flags, and authorization boundaries.

See `BUILD_STATUS.md` for the honest line between what's machine-verified and what still needs human eyes.

## Deployment (Vercel + Neon/Supabase)

1. Create a Postgres database (Neon, Supabase, RDS…). Grab the connection string.
2. Push this repo to GitHub → import into Vercel.
3. Set env vars from `.env.example`. **Production must-dos:**
   - Fresh `SESSION_SECRET` and `APP_ENCRYPTION_KEY` (`openssl rand -base64 32` each)
   - `ALLOW_DEV_OTP=false`, `SMS_DRIVER=msg91` (+ MSG91 keys)
   - `EMAIL_DRIVER=resend` (+ `RESEND_API_KEY`)
   - `STORAGE_DRIVER=s3` (+ bucket credentials — Cloudflare R2 works via `S3_ENDPOINT`)
   - `APP_URL=https://yourdomain`
4. Run migrations once against prod: `DATABASE_URL=... npx prisma migrate deploy`
5. (Optional) seed a first admin by running a trimmed seed, or insert a `users` row with `role='ADMIN'` directly.

Vercel's build command is just `npm run build`; `prisma generate` runs automatically via `postinstall`-free schema config (the client uses the WASM query compiler — no native engine download needed at runtime).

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
