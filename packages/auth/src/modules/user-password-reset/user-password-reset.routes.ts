import type { ContextBase }                  from '@newt-js/core/application'
import type { HttpRouter }                   from '@newt-js/core/http'
import { bodyOf }                            from '@newt-js/core/http'
import { requestHost }                       from '@newt-js/core/http'
// --------------------------------------------------------
import type { UserPasswordResetCreateInput } from './user-password-reset.contract'
import type { UserPasswordReset_Module }     from './user-password-reset.module'

export function registerUserPasswordResetRoutes(router: HttpRouter, userPasswordResets: UserPasswordReset_Module, rateLimits: ContextBase['rateLimits']) {
  const requests = rateLimits.define('userPasswordReset.requests', { limit: 10, windowMs: 60_000 })
  // Public: who lost its password has no session. What comes of it is told by email alone. Each address, a few a minute.
  router.post('/user-password-resets', async request => {
    const body = await bodyOf(request)
    // As given, but for the host the request came to, never one in the body: it says the application.
    const host = requestHost(request) ?? new URL(request.url).host
    await userPasswordResets.create({ ...body as UserPasswordResetCreateInput, host })
    return new Response(null, { status: 204 })
  }, { public: true, rateLimit: { limit: requests, by: 'ip' } })
  return { one: router.group('/user-password-resets/:userPasswordResetId') }
}
