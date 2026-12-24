-- Which platforms a posted item has been checked off for.
ALTER TABLE "ContentItem" ADD COLUMN "postedTo" TEXT[] DEFAULT ARRAY[]::TEXT[];
