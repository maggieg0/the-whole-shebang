-- CreateEnum
CREATE TYPE "GiftVideo" AS ENUM ('UNBOXING', 'USING');

-- AlterTable
ALTER TABLE "ContentItem" ADD COLUMN     "giftId" TEXT,
ADD COLUMN     "giftVideo" "GiftVideo";

-- CreateIndex
CREATE UNIQUE INDEX "ContentItem_giftId_giftVideo_key" ON "ContentItem"("giftId", "giftVideo");

-- AddForeignKey
ALTER TABLE "ContentItem" ADD CONSTRAINT "ContentItem_giftId_fkey" FOREIGN KEY ("giftId") REFERENCES "BrandGift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Gift videos already filmed or edited join the pipeline at the stage they're in.
INSERT INTO "ContentItem" ("id", "userId", "title", "status", "link", "giftId", "giftVideo")
SELECT 'unboxing_' || "id", "userId", "brand" || ' unboxing video',
       (CASE "unboxing" WHEN 'RECORDED' THEN 'VIDEOED' ELSE 'READY' END)::"ContentStatus", "unboxingLink", "id", 'UNBOXING'::"GiftVideo"
FROM "BrandGift" WHERE "unboxing" IN ('RECORDED', 'EDITED')
UNION ALL
SELECT 'using_' || "id", "userId", "brand" || ' using / wearing video',
       (CASE "usingVideo" WHEN 'RECORDED' THEN 'VIDEOED' ELSE 'READY' END)::"ContentStatus", "usingLink", "id", 'USING'::"GiftVideo"
FROM "BrandGift" WHERE "usingVideo" IN ('RECORDED', 'EDITED');
