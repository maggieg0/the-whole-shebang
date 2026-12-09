-- CreateEnum
CREATE TYPE "GiftStage" AS ENUM ('OFFERED', 'SELECTED', 'SHIPPED', 'DELIVERED');

-- CreateEnum
CREATE TYPE "VideoStage" AS ENUM ('NOT_STARTED', 'RECORDED', 'EDITED', 'POSTED');

-- CreateTable
CREATE TABLE "BrandGift" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "clientId" TEXT,
    "stage" "GiftStage" NOT NULL DEFAULT 'OFFERED',
    "offeredDate" TIMESTAMP(3),
    "items" TEXT,
    "itemsUnknown" BOOLEAN NOT NULL DEFAULT false,
    "valueCents" INTEGER,
    "carrier" TEXT,
    "tracking" TEXT,
    "shippedDate" TIMESTAMP(3),
    "deliveredDate" TIMESTAMP(3),
    "unboxing" "VideoStage" NOT NULL DEFAULT 'NOT_STARTED',
    "unboxingLink" TEXT,
    "usingVideo" "VideoStage" NOT NULL DEFAULT 'NOT_STARTED',
    "usingLink" TEXT,
    "postBy" TIMESTAMP(3),
    "link" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandGift_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BrandGift_userId_idx" ON "BrandGift"("userId");

-- AddForeignKey
ALTER TABLE "BrandGift" ADD CONSTRAINT "BrandGift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Move anything already on the old Brand Gifting list into the new pipeline.
INSERT INTO "BrandGift" ("id", "userId", "brand", "stage", "items", "itemsUnknown", "link", "postBy", "usingVideo", "notes", "createdAt")
SELECT 'bg_' || "id", "userId", COALESCE(NULLIF("category", ''), "title"), 'DELIVERED',
       "title", false, "link", "date", CASE WHEN "done" THEN 'POSTED'::"VideoStage" ELSE 'NOT_STARTED'::"VideoStage" END, "notes", "createdAt"
FROM "ListItem" WHERE "list" = 'brand-gifting';
DELETE FROM "ListItem" WHERE "list" = 'brand-gifting';

-- Maggie's note: look at JW PEI next time she needs a gown or dressy occasion dress.
INSERT INTO "ListItem" ("id", "userId", "list", "title", "category", "link", "notes", "createdAt")
SELECT 'jwpei_' || u."id", u."id", 'favorite-finds', 'JW PEI', 'Dresses', 'https://www.jwpei.com',
       'Look here next time you need a nice gown, formal dress or dressy occasion dress.', NOW()
FROM "User" u
WHERE NOT EXISTS (SELECT 1 FROM "ListItem" l WHERE l."userId" = u."id" AND l."list" = 'favorite-finds' AND lower(replace(l."title", ' ', '')) = 'jwpei');
