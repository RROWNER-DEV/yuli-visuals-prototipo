PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS galleries (
 id TEXT PRIMARY KEY,
 title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 100),
 session_type TEXT NOT NULL CHECK(session_type IN ('Personal','Boda','Eventos','Negocios','Familia','Otro')),
 state TEXT NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','selection','ready','delivered','archived')),
 expires_at TEXT,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 revision INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS galleries_recent ON galleries(updated_at DESC,id);
CREATE TABLE IF NOT EXISTS manager_audit (
 id TEXT PRIMARY KEY, gallery_id TEXT NOT NULL REFERENCES galleries(id),
 actor TEXT NOT NULL, action TEXT NOT NULL, revision INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS manager_preferences (
 actor TEXT PRIMARY KEY, hide_tour INTEGER NOT NULL CHECK(hide_tour IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
