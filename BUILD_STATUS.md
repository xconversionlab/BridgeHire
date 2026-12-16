# BUILD STATUS — deployment audit (2026-12-17)

Base: `product/trusted-marketplace` at `f9ac59f11f3bea93abd6e795c328e6d9f7e35ff0`.
Audit branch: `audit/deploy-readiness-20261217`. No main merge or force-push.

**Not a production sign-off.** Local verification uses a disposable PostgreSQL 16.16 database at 127.0.0.1:55432 and local disk storage only. Production build/runtime configuration used fresh local session and encryption keys, `EMAIL_DRIVER=resend`, `ALLOW_DEV_OTP=false`, and a deliberately non-live Resend credential for environment validation only. No delivery was claimed. Earlier production-shaped smoke actions could attempt outbound notification emails using seeded addresses; the browser execution safety review stopped further work. The seed now explicitly disables email notifications for every seeded user while preserving in-app events. A local database query confirmed 14 seed users and zero unsafe preferences before the successful smoke rerun. Live-account behavior is unchanged. No production/shared database was accessed.

## Executed checks

| Command | Exit | Evidence |
|---|---:|---|
| `npm ci` | 0 | dependencies installed |
| `npx prisma generate` | 0 | Prisma 6.19.3 client generated |
| `npm test` | 0 | 40/40 Vitest assertions |
| `npm run typecheck` | 0 | strict TypeScript |
| `npm run build` | 0 | Next.js 15.5.20 production build |
| `npx prisma migrate deploy` | 0 | all three migrations applied to empty local DB: init, `20260929190000_email_otp`, `20261217000000_trust_layer` |
| `npm run db:seed` | 0 | local only; 3 consultancies, 8 seekers, 10 jobs, 29 applications, admin |
| `npm run smoke` | 0 | 68 assertions, 0 failed against final `next start` build: role login, health, admin verification, job posting/duplicate blocking, saved-job isolation, application, shortlist, interview, offer, joined, dual placement confirmation, GST back to pending, tenant and admin authorization, production universal OTP rejection; conversion hidden below 10 applications, and verification queue/review owner payload |

### Earlier attempts and remediation

- `npx prisma migrate deploy`, exit 1: P1001 could not reach localhost because the local database process was not reachable across execution sessions. Re-ran with database and client in the same process environment, exit 0.
- `npm run db:seed`, exit 1: `listen EPERM ... /tmp/tsx-1000/...pipe` (tsx CLI IPC restricted); `node --import tsx` preserves execution without that IPC listener. Re-ran, exit 0.
- `npm run smoke`, exit 1: `next start` exited with `uv_interface_addresses` error, so no HTTP assertions ran. Bound the smoke server explicitly to loopback and checked HTTP health status; re-ran, exit 0.
- The old smoke script relied on universal dev OTP, which is invalid for a production build. The audit changed it to seeded password accounts and checks that production rejects the universal OTP and disabled legacy registration. No live registration, OTP delivery, or password-reset delivery is inferred.

## Browser coverage

A real headless Chromium/Playwright browser was launched. The initial Chromium wrapper launch failed (`/usr/lib/chromium/chromium: not found`, process exit 127); an isolated Chromium binary launched successfully afterward. The first browser run was blocked by execution safety review (risk of incidental outbound email to seeded recipient addresses). After disabling seed email notifications, a browser pass at both 1280px and 390px displayed registration and logged the seeded admin in, then failed at `/admin/verifications`: `locator.click` timeout waiting for NorthStar Careers (exit 1); diagnosis showed `TypeError: Cannot read properties of undefined (reading fullName)`. Fixed the missing owner and document-count fields and ignored ALL filter in the queue/review API; final production build and 68-assertion HTTP smoke passed. Final desktop (1280px) browser rerun passed registration page rendering (no OTP), admin password login and approval, consultancy password login and posting, seeker password login, save/apply, all stages using the candidate drawer, interview, Joined, candidate confirmation and GST re-verification. No uncaught page exceptions. This is not an OTP-registration pass. Final 390px browser pass repeated the same seeded-account UI journey successfully including admin approval, posting, save/apply, stage transitions, interview, Joined, candidate confirmation and GST change. Browser harness `node /tmp/bh-db/browser.mjs` exited 0 for both viewport widths. No drag-and-drop gesture was exercised; the existing candidate drawer advance buttons were used.

## Not verified / external blockers

- Real Resend OTP request, delivery, new-account registration through received code, password-reset delivery and consumption: no live Resend credential/verified sender available. No simulated email, no production OTP bypass.
- Real S3/R2 multipart upload and authorized download: no real bucket/credentials available. Local seed files are not proof of object storage.
- Production deployment, production DB migrations, first admin bootstrap and actual environment setup: not performed.
- Rate limits are in-memory per instance; Redis is not present. Vercel requires S3, not local disk.

## Human deployment checklist

1. Verify sending domain in Resend and provide API key/sender. Test received OTP and reset emails with actual inboxes.
2. Provision private S3/R2 bucket and scoped credentials; test real upload/download and access denial for unrelated accounts.
3. Set Vercel variables from `.env.example`: `NODE_ENV=production` (provided by Next/Vercel), `DATABASE_URL`, `APP_URL`, `SESSION_SECRET`, `APP_ENCRYPTION_KEY`, `EMAIL_DRIVER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, `ALLOW_DEV_OTP=false`, `STORAGE_DRIVER=s3`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`; `S3_ENDPOINT` for R2 (omit for AWS). Optional `ANTHROPIC_API_KEY` only if enabling that parsing path. Do not set dev OTP/seed values or local storage directory in production.
4. Run `npx prisma migrate deploy` against the intended production database after backup. Never seed production.
5. Create the first admin directly in the database with verified email and appropriately hashed password if using password login; verify actual login.
6. Finish the unverified browser/email/storage checks before public launch.
