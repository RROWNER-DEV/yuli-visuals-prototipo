-- Upload intent is persisted before the first provider write. Lease protects concurrent retries.
ALTER TABLE gallery_uploads ADD COLUMN recovery_plan TEXT;
ALTER TABLE gallery_uploads ADD COLUMN lease_token TEXT;
ALTER TABLE gallery_uploads ADD COLUMN lease_until INTEGER NOT NULL DEFAULT 0;
