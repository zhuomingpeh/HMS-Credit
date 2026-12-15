-- Additive, repeatable migration; existing records and authentication remain intact.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "sourceEnvironment" TEXT NOT NULL DEFAULT 'legacy';
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "firstContactAttemptAt" TIMESTAMP(3);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "firstContactAt" TIMESTAMP(3);
ALTER TABLE "Applicant" ADD COLUMN IF NOT EXISTS "lastSubmittedAt" TIMESTAMP(3);
UPDATE "Applicant" SET "lastSubmittedAt" = "createdAt" WHERE "lastSubmittedAt" IS NULL;
ALTER TABLE "Applicant" ALTER COLUMN "lastSubmittedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Applicant" ALTER COLUMN "lastSubmittedAt" SET NOT NULL;
ALTER TABLE "Applicant" ADD COLUMN IF NOT EXISTS "firstContactAttemptAt" TIMESTAMP(3);
ALTER TABLE "Applicant" ADD COLUMN IF NOT EXISTS "firstContactAt" TIMESTAMP(3);
ALTER TABLE "SingpassAuthSession" ADD COLUMN IF NOT EXISTS "placement" TEXT NOT NULL DEFAULT 'application';
CREATE TABLE IF NOT EXISTS "IntakeMetric" (
  "key" TEXT PRIMARY KEY,
  "day" TIMESTAMP(3) NOT NULL,
  "channel" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "environment" TEXT NOT NULL,
  "placement" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS "IntakeMetric_day_environment_idx" ON "IntakeMetric"("day", "environment");
ALTER TABLE "IntakeMetric" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "IntakeMetric" FROM anon, authenticated;
COMMIT;
