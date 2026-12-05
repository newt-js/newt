/** auth's own application: the one at the base's host itself, and not at a subdomain of it. */
const AUTH_SLUG = 'auth'

/**
 * Where applications are: auth's own at this address, and each other at a subdomain of it. The public address of the
 * backend unless `.env` gives another, as auth's own is the people of whoever uses auth in its process.
 */
function base(): URL {
  return new URL(Bun.env.AUTH_APPLICATIONS_URL || Bun.env.PUBLIC_URL || 'http://localhost:3000')
}

/** The slug of the application a host is of, or null when the host is neither the base's nor one subdomain of it. */
export function slugAtHost(host: string): string | null {
  const lower = host.trim().toLowerCase()
  if (lower === base().host) {
    return AUTH_SLUG
  }
  const suffix = `.${base().host}`
  const slug = lower.endsWith(suffix) ? lower.slice(0, -suffix.length) : ''
  // auth's own is only at the base: at a subdomain too, it would have two addresses, and two sessions.
  const isOtherApplication = slug !== AUTH_SLUG && /^[a-z0-9][a-z0-9-]*$/.test(slug)
  return isOtherApplication ? slug : null
}

/** The address of an application: the base's for auth's own, a subdomain of it for any other. */
export function applicationUrlOf(slug: string): string {
  const url = base()
  return slug === AUTH_SLUG ? url.origin : `${url.protocol}//${slug}.${url.host}`
}

/** Where auth's app is at each address: `/auth` gives `/auth/sign-in`; the root, `/sign-in`. */
function pageOf(slug: string, app: string, page: string): string {
  return `${applicationUrlOf(slug)}${app.replace(/\/+$/, '')}/${page}`
}

/** auth's login page at an application's address, in auth's app at `app`. */
export function signInUrlOf(slug: string, app = '/'): string {
  return pageOf(slug, app, 'sign-in')
}

/** auth's page to set a password from an email link, at an application's address: the token goes in the fragment. */
export function accessUrlOf(slug: string, app = '/'): string {
  return pageOf(slug, app, 'access')
}
