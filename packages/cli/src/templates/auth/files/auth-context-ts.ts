/**
 * src/contexts/auth/auth.context.ts: newt's auth, from its package, opened as every context is, so it sits beside them.
 * `Auth_Context` is the package's context as a type, which `newt add deps <context>/<module> auth` hands a module, and
 * as a value it opens it where auth.site.ts says.
 */
export const AUTH_CONTEXT_TS = `import { Auth_Context as Newt_Auth_Context } from '@newt-js/auth'
import type { DataPlace } from '@newt-js/core/application'
import type { Platform } from '@newt-js/core/application'
import type { ContextToRun } from '@newt-js/core/http'
// --------------------------------------------------------
import { authSite } from './auth.site'

/**
 * auth, where everyone signs in: newt's, in \`@newt-js/auth\`, with its modules and migrations. Here it is only opened
 * where this backend wants it, as every context is, so it sits beside the others in src/contexts.
 */
export type Auth_Context = Newt_Auth_Context

export const Auth_Context = {

  open(
    platform: Platform,
    place: DataPlace,
  ): Promise<ContextToRun & { context: Auth_Context }> {
    return Newt_Auth_Context.open(platform, place, authSite())
  },

}
`
