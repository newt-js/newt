-- When an admin took its access away: its row stays, so that it is the same user if it is given access again.
ALTER TABLE "user" ADD COLUMN revoked_at TEXT;
