PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS gallery_assets(
 id TEXT PRIMARY KEY, gallery_id TEXT NOT NULL REFERENCES galleries(id),
 position INTEGER NOT NULL CHECK(position>=0), preview_key TEXT NOT NULL,
 final_key TEXT, UNIQUE(gallery_id,position)
);
CREATE INDEX IF NOT EXISTS gallery_assets_gallery ON gallery_assets(gallery_id,position);
CREATE TABLE IF NOT EXISTS portal_grants(
 id TEXT PRIMARY KEY, gallery_id TEXT NOT NULL REFERENCES galleries(id),
 token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL,
 revoked_at INTEGER, max_selection INTEGER NOT NULL CHECK(max_selection BETWEEN 1 AND 100),
 selected_json TEXT NOT NULL DEFAULT '[]', submitted_at INTEGER,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS portal_grants_gallery ON portal_grants(gallery_id);
CREATE UNIQUE INDEX IF NOT EXISTS portal_one_active ON portal_grants(gallery_id) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS portal_sessions(
 token_hash TEXT PRIMARY KEY, grant_id TEXT NOT NULL REFERENCES portal_grants(id),
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS portal_session_grant ON portal_sessions(grant_id);
