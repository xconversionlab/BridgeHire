# BUILD STATUS — honest verification ledger

Principle: **built ≠ eyes-verified.** This file states exactly what was
machine-verified for the trust-layer revision and what was not.

## Machine-verified on this revision

| Check | Result |
|---|---|
| `tsc --noEmit` (strict) | clean, exit 0 |
| `next build` (Next.js 15.5.20, `NODE_ENV=production`) | clean, exit 0, 102 routes in the build manifest |
| Unit tests (vitest) | **40/40 pass** — previous 31, plus query-filter composition, duplicate detection, PDF signature, journey index, deterministic job draft |

Production build was given a non-placeholder `SESSION_SECRET` (32+ chars), a base64 32-byte `APP_ENCRYPTION_KEY`, `EMAIL_DRIVER=resend` and a `RESEND_API_KEY`. Those are required because `src/server/env.ts` validates at import. No email was sent.

## Not re-run on this revision

| Check | Why |
|---|---|
| `prisma migrate deploy` | No PostgreSQL server in the environment that produced this revision |
| `npm run db:seed` | Same. The script now refuses any `DATABASE_URL` that is not localhost |
| `npm run smoke` | Needs Postgres, a reseed, and `next start`. An older 39-assertion run does **not** cover this revision |
| Browser rendering, drag-and-drop, mobile layout, real resume upload | Not exercised in a browser |
| Resend delivery, S3, Anthropic resume parsing | Code paths exist; no live credential was called |

## Not eyes-verified (needs a human in a browser)

- Visual rendering of every page, including StageTrack, the kanban, and the new admin Jobs and Plans screens.
- Drag-and-drop feel. The status API is what the board calls; the gesture itself is untested.
- Multipart resume and KYC uploads from a browser. Magic-byte checks are unit-tested for a PDF header only.
- Mobile bottom navigation and sheets at a phone width.
- A real OTP, password-reset, interview, and status email through Resend.
- The S3 driver against a real bucket.

## Suggested first-run checklist

1. Apply `prisma/migrations`, including `20261217000000_trust_layer`, against a disposable database.
2. Seed only against localhost. Sign in as each seeded role with the email code.
3. Post a job, apply, move the candidate through the pipeline, schedule an interview, record Joined, and confirm the placement as the candidate.
4. Save a job and confirm it appears on the seeker home.
5. Change a verified consultancy’s GST and confirm it returns to pending.
6. Send one real OTP and one password-reset email from staging.
