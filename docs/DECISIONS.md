# Engineering Decisions

The PRD was treated as the single source of truth. Every decision below is an
*engineering* choice inside the documented architecture — no product scope was
added, removed, or redesigned.

## Auth & sessions
- **OTP-primary, password secondary** (PRD §6): OTPs are 6-digit, DB-stored as HMAC hashes with attempt lockout and a database-backed issuance cap (5/hr/phone) that stays correct across instances. `ALLOW_DEV_OTP` + `DEV_OTP_CODE` provide a dev backdoor that is refused when `NODE_ENV=production`.
- **DB-backed opaque session tokens** instead of JWTs: revocable (suspension takes effect immediately), sha256-hashed at rest, httpOnly cookie, 30-day TTL. PRD §13 calls for suspension + audit; stateless JWTs can't be revoked cleanly.
- Phone numbers normalised to E.164 (+91) at the validation layer.

## Data layer
- **Prisma 6 with `engineType = "client"`** (WASM query compiler) + `@prisma/adapter-pg`: no native engine binary needed at runtime — deploys anywhere Node runs, including build environments that block `binaries.prisma.sh`.
- **Initial migration SQL is hand-written** (`prisma/migrations/20260710000000_init/`) and includes `pg_trgm` GIN indexes for job search. On a normal network, `prisma migrate dev` continues from it seamlessly.
- **Stage history is a normalized table** (`application_events`), not JSON: it powers seeker timelines, funnel/velocity analytics, and recruiter-activity reports with plain SQL, and is immutable by convention (no update path exists).
- **Optimistic concurrency via `Application.version`** (PRD §23): stage moves are conditional updates (`WHERE version = ?`); a miss returns `409 STALE_UPDATE` with fresh state so clients re-render instead of clobbering.
- **Duplicate-apply prevention at the DB level** — unique `(jobId, seekerId)` — plus a friendly 409 at the service layer.

## Security & privacy (PRD §13, §19, §21)
- **KYC identifiers encrypted at rest** with AES-256-GCM (`enc.v1.<iv>.<tag>.<data>`, base64url). Decrypted only for admins in the review endpoint; org members see masked values.
- **Files are never public URLs.** Resumes stream through `/api/files/resume/[seekerId]` which enforces the §19 access rule (self / admin / applied-to org / opt-in pool); KYC docs stream through an admin-only route. The storage driver (local/S3) is an implementation detail behind those routes.
- **Tenant isolation** is centralized in guards (`requireOrgMember`, `requireVerifiedOrg`, `requireOrgOwner`); every org-scoped query filters by the caller's `orgId` from the guard, never from client input.
- **Audit log** (`audit()` helper) is fire-and-forget so audit writes never block user actions, with actor, entity, old/new values, and IP.
- Security headers + CSP in `next.config.ts`; bcrypt(12) for passwords; in-memory sliding-window rate limits on auth, apply, and flag endpoints (production path: swap the Map for Redis without touching call sites).

## Matching & parsing
- **Match score** = 75% weighted skill overlap (must-skills ×2) + 25% experience fit, 0–100. Deterministic, explainable (`matchedMust/missingMust` shown in the candidate drawer). PRD FR-09 calls for "basic" matching; ML deferred per §24.
- **Resume parsing** is rule-based (unpdf for PDF, mammoth for DOCX, then heuristics over a ~200-term skill vocabulary), with optional Anthropic-powered extraction when `ANTHROPIC_API_KEY` is set. Upload always succeeds even when parsing fails (`parseStatus='failed'` → manual entry), per FR-07.

## Notifications (PRD §16)
- DB rows + **30-second React Query polling** (PRD explicitly allows polling for MVP) + email via driver. `emitEvent` fans out honoring per-type user prefs; the catalog in `constants.ts` is the single source for types, audiences, and defaults.

## API conventions
- Uniform JSON envelope `{ok, data} | {ok, error:{code,message,details}}` with an `x-request-id` on every response.
- Route handlers are thin: parse (zod) → guard → service → envelope. All business logic lives in `src/server/services/*` so it's testable without HTTP.
- `statusChangeSchema` accepts both canonical (`status`/`expectedVersion`) and client alias (`toStatus`/`version`) field names via a zod preprocess, keeping the kanban/drawer contract stable.
- Team invite tokens are stored **hash-only**; the raw link exists only in the invite email (and the POST response at creation). The team page therefore can't re-copy old invite links — a deliberate security trade.

## Frontend
- **Hand-written shadcn-style kit** (22 components on Radix primitives) because the shadcn CLI registry was unreachable in the build environment; visually and API-identical to shadcn output.
- **Signature element — StageTrack**: a segmented "bridge" progress rail spanning application → placement, reused in the hero, auth panel, seeker timeline, and list rows. Terminal states (Rejected/Withdrawn) collapse to a single honest marker rather than faking progress. This is the product thesis rendered as a component.
- Design tokens: trust-blue primary `hsl(224 72% 46%)`, ink navy, verified-green; Inter Variable (body) + Bricolage Grotesque (display). Status colors follow PRD §10 exactly (New=gray, Screening=blue, Shortlisted=green, Interview=amber, Offer=purple, Joined=success, Rejected=danger).
- Kanban drag-drop uses optimistic UI with an **undo toast**; drops onto "Rejected" open the mandatory-reason dialog before committing; `STALE_UPDATE` conflicts toast + refetch.
- CTC entered/displayed in **LPA**, stored as annual INR (PRD §10).

## Testing & verification
- 29 vitest unit tests: matching math, completeness weights, crypto round-trips, rate-limit windows, transition/apply/job schema rules, phone normalisation.
- 39-assertion HTTP smoke suite (`scripts/smoke.ts`) run against the **production build** with fresh seed data (`npm run smoke`), covering all three role journeys end-to-end including failure paths (dup-apply 409, stale-version 409, reject-without-reason, unauthorized access).

## Known deferrals (per PRD §24)
AI/semantic matching, interview calendars, WhatsApp, payments/monetisation enforcement beyond the `subscriptionTier` field, custom pipeline stages, direct-employer portal, multi-language UI.
