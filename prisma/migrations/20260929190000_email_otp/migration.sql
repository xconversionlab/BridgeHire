-- Switch transient OTP storage from phone to email.
-- Existing OTP rows are intentionally discarded because OTPs are short-lived
-- authentication secrets and must not be reused across the migration.
TRUNCATE TABLE "otp_codes";

DROP INDEX IF EXISTS "otp_codes_phone_createdAt_idx";

ALTER TABLE "otp_codes" RENAME COLUMN "phone" TO "email";

CREATE INDEX "otp_codes_email_createdAt_idx" ON "otp_codes"("email", "createdAt");
