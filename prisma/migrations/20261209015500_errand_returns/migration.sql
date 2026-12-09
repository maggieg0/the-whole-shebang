-- AlterTable
ALTER TABLE "Errand" ADD COLUMN     "returnId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Errand_returnId_key" ON "Errand"("returnId");


-- Open returns and exchanges already on Returns & Warranties become errands.
INSERT INTO "Errand" ("id", "userId", "title", "area", "place", "dueDate", "returnId", "notes", "done", "createdAt")
SELECT 'ret_' || "id", "userId",
       CASE WHEN "category" = 'Exchange' THEN 'Exchange: ' ELSE 'Return: ' END || "title",
       'HOME', COALESCE(NULLIF("extra", ''), 'Returns drop-off'), "date", "id", "notes", false, NOW()
FROM "ListItem"
WHERE "list" = 'returns' AND "done" = false AND COALESCE("category", 'Return') IN ('Return', 'Exchange', '');
