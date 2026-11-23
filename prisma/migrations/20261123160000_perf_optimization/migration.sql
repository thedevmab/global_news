-- Feed query performance optimization (Homepage, latest news, category feeds, breaking news, ads)

-- 1. Index for published articles feed (Homepage, News, RSS, latest API):
-- Covers WHERE status = 'PUBLISHED' AND deletedAt IS NULL AND hideFromHomepage = false ORDER BY publishedAt DESC, id DESC
CREATE INDEX IF NOT EXISTS "Article_published_feed_idx" 
  ON "Article" ("publishedAt" DESC, "id" DESC) 
  WHERE "status" = 'PUBLISHED' AND "deletedAt" IS NULL AND "hideFromHomepage" = false;

-- 2. Index for category article feeds (Category pages, Homepage category sections):
-- Covers WHERE categoryId = ... AND status = 'PUBLISHED' AND deletedAt IS NULL ORDER BY pinToCategory DESC, publishedAt DESC, id DESC
CREATE INDEX IF NOT EXISTS "Article_category_feed_idx" 
  ON "Article" ("categoryId", "pinToCategory" DESC, "publishedAt" DESC, "id" DESC) 
  WHERE "status" = 'PUBLISHED' AND "deletedAt" IS NULL;

-- 3. Index for breaking news banner:
-- Covers WHERE status = 'PUBLISHED' AND deletedAt IS NULL AND isBreaking = true ORDER BY publishedAt DESC
CREATE INDEX IF NOT EXISTS "Article_breaking_active_idx" 
  ON "Article" ("publishedAt" DESC) 
  WHERE "status" = 'PUBLISHED' AND "deletedAt" IS NULL AND "isBreaking" = true;

-- 4. Index for active ad selection:
-- Covers WHERE slotId = ... AND isActive = true ORDER BY createdAt DESC
CREATE INDEX IF NOT EXISTS "Advertisement_active_slot_idx" 
  ON "Advertisement" ("slotId", "createdAt" DESC) 
  WHERE "isActive" = true;
