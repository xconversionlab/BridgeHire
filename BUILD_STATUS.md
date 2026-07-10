# BUILD STATUS — honest verification ledger

Principle: **built ≠ eyes-verified.** This file states exactly what was
machine-verified in the build environment and what still needs human eyes.

## ✅ Machine-verified (in this environment)

| Check | Result |
|---|---|
| `tsc --noEmit` (strict) | clean, exit 0 |
| `next build` (production) | clean, 62 routes compiled, exit 0 |
| Prisma migration applied to Postgres 16 | all 17 tables + indexes created |
| Seed script | full dataset created (1 admin, 3 orgs, 8 seekers, 10 jobs, 29 applications w/ events, notes, notifications, audit, flag, invite) |
| Unit tests (vitest) | **29/29 pass** — matching, completeness, crypto round-trip, rate-limit, validation rules |
| HTTP smoke suite vs production server | **39/39 pass** — see below |

Smoke coverage (real HTTP against `next start` + seeded DB):
- OTP login for seeker / consultancy / admin
- Public job search (verified-only) + job detail
- Apply → 201, duplicate apply → **409 DUPLICATE_APPLICATION**
- Seeker dashboard, applications list, timeline events, notifications
- Consultancy pipeline load, candidate detail w/ match breakdown
- Stage advance, stale version → **409 STALE_UPDATE**, reject-without-reason → 4xx
- Notes, analytics assembly, talent search, team roster, job creation
- Admin: platform stats, verification queue, **decrypted GST matches `^\d{2}[A-Z0-9]{13}$`**, approve flow, users, audit logs, flags
- AuthZ: seeker blocked from admin, anon blocked from pipeline, anon `/me` → null (not 500)

## ⚠️ NOT eyes-verified (needs a human in a browser)

- **Visual rendering** of every page — no browser was available in this
  environment, so layout, spacing, fonts, and the StageTrack animation have
  not been seen rendered. The HTML/CSS compiles and the routes return 200,
  but pixels are unverified.
- **Drag-and-drop feel** of the kanban (@hello-pangea/dnd) — logic is
  smoke-tested via the status API it calls, but the drag interaction itself
  is untested.
- **File upload UX** through the browser (drag-drop zones) — the upload API
  routes work (seed writes real files that stream back), but multipart
  browser uploads weren't exercised.
- **Mobile responsive behavior** — responsive classes are in place
  (sidebar → bottom-nav breakpoint, etc.) but unseen on a real viewport.
- **Real SMS (MSG91) and email (Resend) delivery** — only the console
  drivers ran. The driver interfaces are wired per their docs but no real
  message was sent.
- **S3 storage driver** — only the local driver ran. aws4fetch presigning
  code is written to the S3 API spec but not hit against a real bucket.
- **Anthropic-powered resume parsing** — heuristic path verified; the
  API-key path is written but not called.

## Suggested first-run human checklist

1. `npm run dev`, sign in as each seeded role, click every nav item.
2. Drag a candidate across the kanban; drop one on nothing; drop one on Rejected.
3. Upload a real PDF resume as a seeker and check the parse pre-fill.
4. Resize to mobile width; verify bottom-nav + sheets.
5. Point `SMS_DRIVER`/`EMAIL_DRIVER` at real providers in staging and run one OTP + one status-change email.
