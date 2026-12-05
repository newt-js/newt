/** src/contexts/auth/auth.site.ts: where auth answers, at the host of PUBLIC_URL and a subdomain of it per application. */
export const AUTH_SITE_TS = `import type { Site } from '@newt-js/core/http'
import { siteOf } from '@newt-js/core/http'

/**
 * Where auth answers: its API at /auth/api, at the host of PUBLIC_URL for whoever administers auth, and at a subdomain
 * of it for each application, as part of its issuer (an application staff's is \`http://staff.localhost:3000/auth/api\`).
 * auth has no screens of its own.
 */
export function authSite(): Site {
  return siteOf('auth', { host: new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname, subdomains: true, api: '/auth/api' })
}
`
