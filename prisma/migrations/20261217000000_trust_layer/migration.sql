-- Additive trust layer. Does not rewrite existing rows or enum values.

CREATE TABLE "saved_jobs" (
    "id" UUID NOT NULL,
    "seekerId" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_jobs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "interviews" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "mode" TEXT NOT NULL,
    "detail" TEXT,
    "note" TEXT,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "placement_confirmations" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "recruiterConfirmedAt" TIMESTAMP(3),
    "recruiterUserId" UUID,
    "seekerConfirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "placement_confirmations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "platform_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key")
);

CREATE UNIQUE INDEX "saved_jobs_seekerId_jobId_key" ON "saved_jobs"("seekerId", "jobId");
CREATE INDEX "saved_jobs_seekerId_createdAt_idx" ON "saved_jobs"("seekerId", "createdAt" DESC);
CREATE UNIQUE INDEX "interviews_applicationId_key" ON "interviews"("applicationId");
CREATE UNIQUE INDEX "placement_confirmations_applicationId_key" ON "placement_confirmations"("applicationId");
CREATE INDEX "placement_confirmations_seekerConfirmedAt_idx" ON "placement_confirmations"("seekerConfirmedAt");

ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_seekerId_fkey" FOREIGN KEY ("seekerId") REFERENCES "seeker_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "saved_jobs" ADD CONSTRAINT "saved_jobs_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "placement_confirmations" ADD CONSTRAINT "placement_confirmations_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "placement_confirmations" ADD CONSTRAINT "placement_confirmations_recruiterUserId_fkey" FOREIGN KEY ("recruiterUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
