-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('LISTED', 'SOLD', 'SHIPPED', 'PAID');

-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "goneAt" TIMESTAMP(3),
ADD COLUMN     "goneNote" TEXT;

-- CreateTable
CREATE TABLE "Errand" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "area" "TaskArea" NOT NULL DEFAULT 'PERSONAL',
    "place" TEXT,
    "dueDate" TIMESTAMP(3),
    "saleId" TEXT,
    "notes" TEXT,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Errand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sale" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "inventoryItemId" TEXT,
    "platform" TEXT,
    "status" "SaleStatus" NOT NULL DEFAULT 'LISTED',
    "listPriceCents" INTEGER,
    "soldPriceCents" INTEGER,
    "feesCents" INTEGER,
    "buyer" TEXT,
    "carrier" TEXT,
    "dropOff" TEXT,
    "tracking" TEXT,
    "shipBy" TIMESTAMP(3),
    "link" TEXT,
    "notes" TEXT,
    "listedDate" TIMESTAMP(3),
    "soldDate" TIMESTAMP(3),
    "shippedDate" TIMESTAMP(3),
    "paidDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Errand_saleId_key" ON "Errand"("saleId");

-- CreateIndex
CREATE INDEX "Errand_userId_done_idx" ON "Errand"("userId", "done");

-- CreateIndex
CREATE INDEX "Sale_userId_status_idx" ON "Sale"("userId", "status");

-- AddForeignKey
ALTER TABLE "Errand" ADD CONSTRAINT "Errand_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
