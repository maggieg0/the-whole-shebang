-- AlterTable
ALTER TABLE "BrandGift" ADD COLUMN     "bundleId" TEXT;

-- AddForeignKey
ALTER TABLE "BrandGift" ADD CONSTRAINT "BrandGift_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "ContentItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
