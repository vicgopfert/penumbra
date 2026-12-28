-- AlterTable
ALTER TABLE "User" ADD COLUMN     "usageMetricsConsentVersion" SMALLINT,
ADD COLUMN     "usageMetricsConsentVersionAt" TIMESTAMP(3);

-- Os consentimentos dados até aqui foram dados ao texto 1, na data que já está gravada.
UPDATE "User"
SET "usageMetricsConsentVersion" = 1, "usageMetricsConsentVersionAt" = "usageMetricsConsentAt"
WHERE "usageMetricsConsentAt" IS NOT NULL;
