ALTER TABLE storage_connections ADD COLUMN account_id TEXT;
ALTER TABLE storage_oauth_states ADD COLUMN action TEXT NOT NULL DEFAULT 'connect' CHECK(action IN ('connect','reconnect'));
