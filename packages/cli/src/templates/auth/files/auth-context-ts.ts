/**
 * src/contexts/auth/auth.context.ts: newt's auth, from its package, opened as every context is, so it sits beside them.
 * `Auth_Context` extends the package's context: its open says where auth answers, and `newt add deps
 * <context>/<module> auth` hands it to a module.
 */
export const AUTH_CONTEXT_TS = `import { Auth_Context as Newt_Auth_Context } from '@newt-js/auth'
import type { DataPlace } from '@newt-js/core/application'
import type { Platform } from '@newt-js/core/application'
import type { ContextToRun } from '@newt-js/core/http'

/**
 * auth, where everyone signs in: newt's, in \`@newt-js/auth\`, with its modules and migrations. Here it is only opened
 * where this backend wants it, as every context is, so it sits beside the others in src/contexts.
 */
export class Auth_Context extends Newt_Auth_Context {

  static override open(
    platform: Platform,
    place: DataPlace,
  ): Promise<ContextToRun & { context: Auth_Context }> {
    // Its API at the host of PUBLIC_URL, and at a subdomain of it per application, as part of its issuer
    // (an application staff's is \`http://staff.localhost:3000/auth/api\`).
    const site = {
      host: new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname,
      subdomains: true,
      app: '',
      api: '/auth/api',
    }
    return super.open(platform, place, site)
  }

}
`
