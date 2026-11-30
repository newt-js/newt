-- Where an application's people go once signed in. `/` is auth's own page at its address: auth's own application stays
-- there, its console. The others start at the origin of their first client, or at auth's page until an admin says where.
ALTER TABLE "application" ADD COLUMN home_url TEXT NOT NULL DEFAULT '/';

UPDATE "application" SET home_url = COALESCE((
  SELECT substr(uri, 1, instr(uri, '//') + 1 + instr(substr(uri, instr(uri, '//') + 2), '/'))
  FROM (
    SELECT json_extract(redirect_uris, '$[0]') AS uri
    FROM "application_client"
    WHERE application_id = "application".id AND deleted_at IS NULL
    ORDER BY created_at
    LIMIT 1
  )
), '/')
WHERE slug <> 'auth';
