-- CreateTable
CREATE TABLE "ShopMyEmail" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "brand" TEXT,
    "detail" TEXT,
    "refId" TEXT,
    "open" BOOLEAN NOT NULL DEFAULT false,
    "at" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShopMyEmail_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopMyCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "site" TEXT,
    "offer" TEXT,
    "previousOffer" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "change" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL,
    "orders" INTEGER NOT NULL DEFAULT 0,
    "earnedCents" INTEGER NOT NULL DEFAULT 0,
    "weekEnd" TIMESTAMP(3),
    "contentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShopMyCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShopMySpotlight" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "brand" TEXT NOT NULL,
    "weekEnd" TIMESTAMP(3) NOT NULL,
    "daysLive" INTEGER NOT NULL,
    "liveSince" TIMESTAMP(3) NOT NULL,
    "clicks" INTEGER NOT NULL,
    "orders" INTEGER NOT NULL,
    "earnedCents" INTEGER NOT NULL,
    "isNew" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ShopMySpotlight_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopMyEmail_userId_messageId_key" ON "ShopMyEmail"("userId", "messageId");

-- CreateIndex
CREATE INDEX "ShopMyCode_userId_idx" ON "ShopMyCode"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ShopMySpotlight_userId_brand_weekEnd_daysLive_key" ON "ShopMySpotlight"("userId", "brand", "weekEnd", "daysLive");

-- AddForeignKey
ALTER TABLE "ShopMyEmail" ADD CONSTRAINT "ShopMyEmail_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopMyCode" ADD CONSTRAINT "ShopMyCode_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShopMySpotlight" ADD CONSTRAINT "ShopMySpotlight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
