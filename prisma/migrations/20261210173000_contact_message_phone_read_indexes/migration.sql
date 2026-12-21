-- Add phone number, isRead boolean, and query indexes to ContactMessage

ALTER TABLE "ContactMessage"
  ADD COLUMN IF NOT EXISTS "phone" TEXT,
  ADD COLUMN IF NOT EXISTS "isRead" BOOLEAN NOT NULL DEFAULT false;

-- Sync existing non-NEW messages as read
UPDATE "ContactMessage"
SET "isRead" = true
WHERE "status" <> 'NEW' AND "isRead" = false;

CREATE INDEX IF NOT EXISTS "ContactMessage_createdAt_idx"
  ON "ContactMessage" ("createdAt" DESC);

CREATE INDEX IF NOT EXISTS "ContactMessage_email_idx"
  ON "ContactMessage" ("email");
