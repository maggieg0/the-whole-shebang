-- CreateEnum
CREATE TYPE "SeriesKind" AS ENUM ('SERIES', 'PROJECT');

-- CreateEnum
CREATE TYPE "SeriesStatus" AS ENUM ('PLANNING', 'ACTIVE', 'PAUSED', 'DONE');

-- AlterTable
ALTER TABLE "ContentItem" ADD COLUMN     "seriesId" TEXT;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "seriesId" TEXT;

-- CreateTable
CREATE TABLE "Series" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "SeriesKind" NOT NULL DEFAULT 'SERIES',
    "status" "SeriesStatus" NOT NULL DEFAULT 'PLANNING',
    "title" TEXT NOT NULL,
    "outline" TEXT,
    "goal" TEXT,
    "cadence" TEXT,
    "platform" TEXT,
    "startDate" TIMESTAMP(3),
    "targetDate" TIMESTAMP(3),
    "link" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Series_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Series_userId_status_idx" ON "Series"("userId", "status");

-- CreateIndex
CREATE INDEX "ContentItem_seriesId_idx" ON "ContentItem"("seriesId");

-- CreateIndex
CREATE INDEX "Task_seriesId_idx" ON "Task"("seriesId");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentItem" ADD CONSTRAINT "ContentItem_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "Series"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Series" ADD CONSTRAINT "Series_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

