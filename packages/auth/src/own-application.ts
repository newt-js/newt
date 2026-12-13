/**
 * The slug of auth's own application, which its first migration creates: its users are auth's admins and the people of
 * whoever uses auth in its process, as studio's panel does. It is at the base's host itself, not at a subdomain, and only
 * a session of it opens auth's routes.
 */
export const AUTH_SLUG = 'auth'
