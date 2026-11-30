-- Someone asked to choose a new password. What comes of it, an email or nothing, is done after.
CREATE TABLE "user_password_reset" (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL,
  application_id TEXT NOT NULL REFERENCES "application" (id),
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
