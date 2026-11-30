-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('SCREENSHOT', 'ARTWORK', 'VIDEO');

-- CreateTable
CREATE TABLE "GameMedia" (
    "gameId" UUID NOT NULL,
    "kind" "MediaKind" NOT NULL,
    "position" SMALLINT NOT NULL,
    "externalId" TEXT NOT NULL,
    "name" TEXT,

    CONSTRAINT "GameMedia_pkey" PRIMARY KEY ("gameId","kind","position")
);

-- AddForeignKey
ALTER TABLE "GameMedia" ADD CONSTRAINT "GameMedia_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;
