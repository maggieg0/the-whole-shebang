-- Every piece of content gets a permanent number (#001, #002, ...). It follows the item everywhere and is never reused.
ALTER TABLE "ContentItem" ADD COLUMN "number" INTEGER;
ALTER TABLE "User" ADD COLUMN "lastContentNumber" INTEGER NOT NULL DEFAULT 0;

-- A delivered package's video to film is now a content item from the start, so it has somewhere to keep its number.
INSERT INTO "ContentItem" ("id", "userId", "title", "giftId", "giftVideo", "createdAt")
SELECT 'unboxing_' || g."id", g."userId", g."brand" || ' unboxing video', g."id", 'UNBOXING'::"GiftVideo", now()
FROM "BrandGift" g
WHERE g."stage" = 'DELIVERED' AND g."unboxing" = 'NOT_STARTED' AND g."bundleId" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "ContentItem" c WHERE c."giftId" = g."id" AND c."giftVideo" = 'UNBOXING')
UNION ALL
SELECT 'using_' || g."id", g."userId", g."brand" || ' using / wearing video', g."id", 'USING'::"GiftVideo", now()
FROM "BrandGift" g
WHERE g."stage" = 'DELIVERED' AND g."unboxing" <> 'NOT_STARTED' AND g."usingVideo" = 'NOT_STARTED'
  AND NOT EXISTS (SELECT 1 FROM "ContentItem" c WHERE c."giftId" = g."id" AND c."giftVideo" = 'USING');

-- When each one really joined the pipeline. Items typed in: when they were created. Gifted videos: when they first
-- showed up there, which for packages already delivered is when gifting was connected to the pipeline
-- (2026-12-24 03:00:35 UTC). Three joined later that evening, at times taken from the app's history.
WITH added AS (
  SELECT c."id", c."userId", c."giftVideo", g."deliveredDate", g."createdAt" AS "giftCreated", c."createdAt",
    c."status" = 'POSTED' AND c."postedTo" @> ARRAY['TikTok', 'Instagram', 'Facebook', 'YouTube', 'Pinterest'] AS "archived",
    c."publishDate",
    CASE
      WHEN g."id" IS NULL THEN c."createdAt"
      WHEN g."id" = 'cmxgk8f6t0017m41k5hiupgzr' AND c."giftVideo" = 'UNBOXING' THEN TIMESTAMP '2026-12-24 03:21:00'
      WHEN g."id" = 'cmy1000ud0003ng1kg7t7hqpr' AND c."giftVideo" = 'USING' THEN TIMESTAMP '2026-12-24 03:45:01'
      WHEN g."id" = 'cmy0zvz8g0001ng1kshe0nx1z' AND c."giftVideo" = 'USING' THEN TIMESTAMP '2026-12-24 03:49:19'
      WHEN g."createdAt" < TIMESTAMP '2026-12-24 03:00:35' AND g."deliveredDate" < TIMESTAMP '2026-12-24'
        AND (c."giftVideo" = 'UNBOXING' OR g."bundleId" IS NOT NULL
          OR EXISTS (SELECT 1 FROM "ContentItem" u WHERE u."id" = 'unboxing_' || g."id" AND u."status" <> 'IDEA'))
        THEN TIMESTAMP '2026-12-24 03:00:35'
      ELSE c."createdAt"
    END AS "addedAt"
  FROM "ContentItem" c LEFT JOIN "BrandGift" g ON g."id" = c."giftId"
), numbered AS (
  -- The Archive first, in the order things were posted. Then everything else in the order it was added.
  SELECT "id", "addedAt", row_number() OVER (
    PARTITION BY "userId"
    ORDER BY "archived" DESC, CASE WHEN "archived" THEN "publishDate" END NULLS LAST, "addedAt",
      "giftVideo" NULLS FIRST, "deliveredDate", "giftCreated", "createdAt", "id"
  ) AS n
  FROM added
)
UPDATE "ContentItem" c SET "number" = numbered.n, "createdAt" = numbered."addedAt" FROM numbered WHERE numbered."id" = c."id";

UPDATE "User" u SET "lastContentNumber" = COALESCE((SELECT max(c."number") FROM "ContentItem" c WHERE c."userId" = u."id"), 0);

CREATE UNIQUE INDEX "ContentItem_userId_number_key" ON "ContentItem"("userId", "number");

-- From here on the database hands out the next number, so nothing can be added without one.
CREATE FUNCTION "content_item_number"() RETURNS trigger AS $$
BEGIN
  IF NEW."number" IS NULL THEN
    UPDATE "User" SET "lastContentNumber" = "lastContentNumber" + 1 WHERE "id" = NEW."userId" RETURNING "lastContentNumber" INTO NEW."number";
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "ContentItem_number" BEFORE INSERT ON "ContentItem" FOR EACH ROW EXECUTE FUNCTION "content_item_number"();
