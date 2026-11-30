-- Where auth tells a client that someone is signed out (OpenID Connect Back-Channel Logout), if it has where.
ALTER TABLE "application_client" ADD COLUMN backchannel_logout_uri TEXT;
