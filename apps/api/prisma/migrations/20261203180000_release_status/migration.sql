-- CreateEnum
CREATE TYPE "ReleaseDatePrecision" AS ENUM ('DAY', 'MONTH', 'QUARTER', 'YEAR', 'TBD');

-- AlterEnum
ALTER TYPE "ReleaseStatus" ADD VALUE 'EARLY_ACCESS' BEFORE 'UPCOMING';

-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "releaseDatePrecision" "ReleaseDatePrecision",
ADD COLUMN     "steamEarlyAccess" BOOLEAN;
