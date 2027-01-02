CREATE TABLE IF NOT EXISTS manager_notifications(
 id TEXT PRIMARY KEY,
 gallery_id TEXT NOT NULL REFERENCES galleries(id),
 kind TEXT NOT NULL CHECK(kind IN ('selection_submitted')),
 created_at INTEGER NOT NULL,
 read_at INTEGER,
 read_by TEXT
);
CREATE INDEX IF NOT EXISTS manager_notifications_unread ON manager_notifications(read_at,created_at);
-- Selection and notification commit together; only the first submission generates a notification.
CREATE TRIGGER IF NOT EXISTS portal_selection_notification
AFTER UPDATE OF submitted_at ON portal_grants
WHEN OLD.submitted_at IS NULL AND NEW.submitted_at IS NOT NULL
BEGIN
 INSERT INTO manager_notifications(id,gallery_id,kind,created_at)
 VALUES (NEW.id,NEW.gallery_id,'selection_submitted',NEW.submitted_at);
END;
