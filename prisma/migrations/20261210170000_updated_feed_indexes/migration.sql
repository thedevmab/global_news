-- Covering partial indexes matching updatedAt DESC, publishedAt DESC feed sorting

CREATE INDEX IF NOT EXISTS "Article_published_updated_feed_idx"
  ON "Article" ("updatedAt" DESC, "publishedAt" DESC, "id" DESC)
  WHERE "status" = 'PUBLISHED' AND "deletedAt" IS NULL AND "hideFromHomepage" = false;

CREATE INDEX IF NOT EXISTS "Article_category_updated_feed_idx"
  ON "Article" ("categoryId", "updatedAt" DESC, "publishedAt" DESC, "id" DESC)
  WHERE "status" = 'PUBLISHED' AND "deletedAt" IS NULL AND "hideFromHomepage" = false;
