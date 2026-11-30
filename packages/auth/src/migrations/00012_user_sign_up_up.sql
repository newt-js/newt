-- Someone asked to sign up to an application. What comes of it, a new user or an email to the one there was, is done after.
CREATE TABLE "user_sign_up" (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL,
  application_id TEXT NOT NULL REFERENCES "application" (id),
  email TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
