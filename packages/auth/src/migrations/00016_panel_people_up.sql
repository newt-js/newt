-- Panel's people were the users of an application "panel", which panel signed in to by OAuth. Now panel uses auth in its
-- process, and its people are auth's own application. They move to it with their ids, as panel knows them by those.
-- Who was in both by the same email stays as panel knew it: its row in auth's own application goes.
DELETE FROM "oauth_authorization"
WHERE user_id IN (
  SELECT own.id FROM "user" own
  JOIN "application" a ON a.id = own.application_id AND a.slug = 'auth'
  WHERE own.email IN (SELECT u.email FROM "user" u JOIN "application" p ON p.id = u.application_id AND p.slug = 'panel')
)
OR client_id IN (
  SELECT c.id FROM "application_client" c JOIN "application" p ON p.id = c.application_id AND p.slug = 'panel'
);

DELETE FROM "sign_in_session"
WHERE application_id IN (SELECT id FROM "application" WHERE slug IN ('auth', 'panel'));

DELETE FROM "sign_in_attempt"
WHERE application_id IN (SELECT id FROM "application" WHERE slug IN ('auth', 'panel'));

DELETE FROM "user_email_link"
WHERE user_id IN (
  SELECT own.id FROM "user" own
  JOIN "application" a ON a.id = own.application_id AND a.slug = 'auth'
  WHERE own.email IN (SELECT u.email FROM "user" u JOIN "application" p ON p.id = u.application_id AND p.slug = 'panel')
);

DELETE FROM "user_credential"
WHERE user_id IN (
  SELECT own.id FROM "user" own
  JOIN "application" a ON a.id = own.application_id AND a.slug = 'auth'
  WHERE own.email IN (SELECT u.email FROM "user" u JOIN "application" p ON p.id = u.application_id AND p.slug = 'panel')
);

DELETE FROM "user"
WHERE application_id = (SELECT id FROM "application" WHERE slug = 'auth')
AND email IN (SELECT u.email FROM "user" u JOIN "application" p ON p.id = u.application_id AND p.slug = 'panel');

UPDATE "user" SET application_id = (SELECT id FROM "application" WHERE slug = 'auth')
WHERE application_id IN (SELECT id FROM "application" WHERE slug = 'panel');

UPDATE "user_sign_up" SET application_id = (SELECT id FROM "application" WHERE slug = 'auth')
WHERE application_id IN (SELECT id FROM "application" WHERE slug = 'panel');

UPDATE "user_password_reset" SET application_id = (SELECT id FROM "application" WHERE slug = 'auth')
WHERE application_id IN (SELECT id FROM "application" WHERE slug = 'panel');

DELETE FROM "application_client"
WHERE application_id IN (SELECT id FROM "application" WHERE slug = 'panel');

DELETE FROM "application" WHERE slug = 'panel';
