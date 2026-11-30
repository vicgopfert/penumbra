-- AlterEnum
ALTER TYPE "HomeTarget" ADD VALUE 'TRY';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ProductEventKind" ADD VALUE 'TRY_PREVIEW';
ALTER TYPE "ProductEventKind" ADD VALUE 'TRY_SAVE';

-- AlterEnum
ALTER TYPE "ProductPage" ADD VALUE 'TRY';

-- AlterTable
ALTER TABLE "ProductEvent" ADD COLUMN     "tryGames" SMALLINT,
ADD COLUMN     "tryTastes" SMALLINT;
