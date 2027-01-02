PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS gallery_uploads(
 id TEXT PRIMARY KEY,
 gallery_id TEXT NOT NULL REFERENCES galleries(id),
 actor TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','complete','failed')),
 input_digest TEXT NOT NULL,
 preview_ref TEXT,
 final_ref TEXT,
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
-- Pilot serializes uploads across the studio for a reliable quota reservation.
CREATE UNIQUE INDEX IF NOT EXISTS gallery_upload_one_pending ON gallery_uploads(status) WHERE status='pending';
CREATE INDEX IF NOT EXISTS gallery_upload_gallery ON gallery_uploads(gallery_id,status);
