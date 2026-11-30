-- A client deleted by an admin is kept, for the authorizations that name it, but nothing finds it any more.
ALTER TABLE "application_client" ADD COLUMN deleted_at TEXT;
