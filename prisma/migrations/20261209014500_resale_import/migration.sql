-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "brand" TEXT,
ADD COLUMN     "condition" TEXT,
ADD COLUMN     "details" TEXT,
ADD COLUMN     "favorites" INTEGER,
ADD COLUMN     "minCents" INTEGER,
ADD COLUMN     "ref" TEXT,
ADD COLUMN     "size" TEXT,
ADD COLUMN     "targetCents" INTEGER,
ADD COLUMN     "views" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Sale_userId_ref_key" ON "Sale"("userId", "ref");

