PRAGMA foreign_keys=ON;
-- One studio per deployment; no shared customer credentials or buckets.
CREATE TABLE IF NOT EXISTS storage_connections(
 provider TEXT PRIMARY KEY CHECK(provider IN ('google','onedrive','dropbox')),
 root_folder TEXT NOT NULL,
 refresh_cipher TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('connected','disconnected')),
 created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS storage_oauth_states(
 state_hash TEXT PRIMARY KEY, actor TEXT NOT NULL, verifier_cipher TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS storage_objects(
 asset_id TEXT NOT NULL REFERENCES gallery_assets(id),
 role TEXT NOT NULL CHECK(role IN ('preview','final')),
 provider TEXT NOT NULL CHECK(provider IN ('google','r2','onedrive','dropbox')),
 object_key TEXT NOT NULL, file_id TEXT, mime_type TEXT NOT NULL,
 size INTEGER NOT NULL CHECK(size>0), digest TEXT NOT NULL,
 PRIMARY KEY(asset_id,role)
);
CREATE INDEX IF NOT EXISTS storage_provider ON storage_objects(provider);
