# BridgeHire launch runbook

Release baseline: 8039787. Do not deploy main, run the development seed on live data, or publish credentials.

## Release gate

- The Dec 30 protected Vercel preview returned 200 at /api/health and 401 for anonymous /api/admin/stats, /api/admin/users and /api/admin/verification-queue.
- The release branch's prior automated tests passed. Any new changes need their own CI and real-service tests.
- The separate clean database bridgehire_live had all three existing migrations applied. The old neondb and the pre-launch backup remain preserved.
- Verify production DATABASE_URL points to bridgehire_live, not the old database, and use fresh encryption/session keys entered directly in hosting secret settings. Do not rotate keys on a populated database without a data migration.
- Verify commercial hosting eligibility and the production domain; do not promote the protected preview as a substitute for a production build.
- Configure verified Resend sender, EMAIL_DRIVER=resend, APP_URL set to the actual HTTPS origin, ALLOW_DEV_OTP=false, and private S3-compatible storage with valid credentials.
- For the first admin, use an operator-confirmed mailbox. From an authorized environment with the correct production variables, set BRIDGEHIRE_ADMIN_EMAIL, BRIDGEHIRE_ADMIN_NAME and BRIDGEHIRE_BOOTSTRAP_CONFIRM=CREATE_FIRST_ADMIN; run npm run db:bootstrap-admin. No password or pre-verified identity is created; the mailbox owner must sign in through the normal OTP flow. Never put this command into an automatic build.
- Verify actual OTP delivery, password reset, first admin login, private resume/KYC upload and download, cross-tenant denial, and end-to-end placement confirmation using approved test identities and synthetic documents. Ensure no test candidate data remains in live service.
- Review the current terms and privacy pages, operator identity, grievance/support contact and data retention with the business owner and qualified counsel. The current demonstration language is not a final legal policy. Confirm mailbox access.
- Confirm shared abuse controls on auth, monitoring and backup restoration; the existing general rate limiter remains per instance. Keep public launch gated until checks pass.

## Pilot operating rules

Five manually verified consultancies, twenty-five genuine vacancies, one hundred opt-in job seekers, ten mutually confirmed placements as targets (not forecasts). Keep seeker applications free. No job guarantee, no paid ads or payments until a deliberate commercial decision. Review consultancy complaints and suspend fraudulent listings promptly. Collect only information needed for recruitment.
