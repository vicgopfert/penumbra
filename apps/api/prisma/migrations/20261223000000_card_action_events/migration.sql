-- AlterEnum
ALTER TYPE "ProductEventKind" ADD VALUE 'NOT_INTERESTED';
ALTER TYPE "ProductEventKind" ADD VALUE 'PLAYED';
ALTER TYPE "ProductEventKind" ADD VALUE 'ACTION_UNDONE';

-- AlterTable
ALTER TABLE "ProductEvent" ADD COLUMN     "undoneKind" "ProductEventKind";
