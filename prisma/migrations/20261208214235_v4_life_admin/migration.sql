-- AlterTable
ALTER TABLE "Contact" ADD COLUMN     "clientId" TEXT,
ADD COLUMN     "company" TEXT,
ADD COLUMN     "instagram" TEXT,
ADD COLUMN     "role" TEXT;

-- AlterTable
ALTER TABLE "ListItem" ADD COLUMN     "priceCents" INTEGER,
ADD COLUMN     "priceCheckedAt" TIMESTAMP(3),
ADD COLUMN     "refId" TEXT,
ADD COLUMN     "targetCents" INTEGER;

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "unnecessary" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "InfoCard" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InfoCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InsurancePolicy" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "carrier" TEXT NOT NULL,
    "planName" TEXT,
    "policyNumber" TEXT,
    "memberId" TEXT,
    "groupNumber" TEXT,
    "phone" TEXT,
    "website" TEXT,
    "premiumCents" INTEGER,
    "premiumRepeat" TEXT,
    "deductibleCents" INTEGER,
    "oopMaxCents" INTEGER,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "coverage" JSONB,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InsurancePolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MoneyAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "limitCents" INTEGER,
    "aprBps" INTEGER,
    "minPaymentCents" INTEGER,
    "dueDay" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MoneyAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountBalance" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "cents" INTEGER NOT NULL,

    CONSTRAINT "AccountBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SymptomLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "time" TEXT,
    "symptom" TEXT NOT NULL,
    "severity" TEXT,
    "location" TEXT,
    "duration" TEXT,
    "triggers" TEXT,
    "relief" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SymptomLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gift" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contactId" TEXT,
    "recipient" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "occasion" TEXT,
    "date" TIMESTAMP(3),
    "priceCents" INTEGER,
    "link" TEXT,
    "reaction" TEXT,
    "given" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Gift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Outfit" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "occasion" TEXT,
    "date" TIMESTAMP(3),
    "pieceIds" TEXT[],
    "rating" INTEGER,
    "notes" TEXT,
    "photoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Outfit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Photo" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "refDate" TIMESTAMP(3),
    "caption" TEXT,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Photo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InfoCard_userId_key_key" ON "InfoCard"("userId", "key");

-- CreateIndex
CREATE INDEX "InsurancePolicy_userId_kind_idx" ON "InsurancePolicy"("userId", "kind");

-- CreateIndex
CREATE INDEX "AccountBalance_accountId_date_idx" ON "AccountBalance"("accountId", "date");

-- CreateIndex
CREATE INDEX "SymptomLog_userId_date_idx" ON "SymptomLog"("userId", "date");

-- CreateIndex
CREATE INDEX "Gift_userId_contactId_idx" ON "Gift"("userId", "contactId");

-- CreateIndex
CREATE INDEX "Photo_userId_kind_refDate_idx" ON "Photo"("userId", "kind", "refDate");

-- AddForeignKey
ALTER TABLE "InfoCard" ADD CONSTRAINT "InfoCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InsurancePolicy" ADD CONSTRAINT "InsurancePolicy_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MoneyAccount" ADD CONSTRAINT "MoneyAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountBalance" ADD CONSTRAINT "AccountBalance_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "MoneyAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SymptomLog" ADD CONSTRAINT "SymptomLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Gift" ADD CONSTRAINT "Gift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Gift" ADD CONSTRAINT "Gift_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Outfit" ADD CONSTRAINT "Outfit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Maggie's reminder: her new insurance plans start January 1, 2027.
INSERT INTO "Task" ("id", "userId", "area", "title", "notes", "dueDate", "priority", "repeat", "done", "createdAt")
SELECT 'ins' || md5(random()::text), "id", 'FINANCE', 'Upload new insurance plans to the Insurance Hub', 'Car, health, dental, vision and gap plans start Jan 1. Add each one in Finance → Insurance Hub.', '2027-01-01 00:00:00', 1, 'NONE', false, NOW()
FROM "User";
