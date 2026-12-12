import type { ContextBase }            from '@newt-js/core/application'
import type { HttpRouter }             from '@newt-js/core/http'
import { bodyOf }                      from '@newt-js/core/http'
import { requestHost }                 from '@newt-js/core/http'
// --------------------------------------------------------
import type { UserSignUpRequestInput } from './user-sign-up.contract'
import type { UserSignUp_Module }      from './user-sign-up.module'

export function registerUserSignUpRoutes(router: HttpRouter, userSignUps: UserSignUp_Module, rateLimits: ContextBase['rateLimits']) {
  const requests = rateLimits.define('userSignUp.requests', { limit: 10, windowMs: 60_000 })
  // Public: who signs up has no session. What comes of it is told by email alone. Each address, a few a minute.
  router.post('/user-sign-ups', async request => {
    const body = await bodyOf(request)
    // As given, but for the host the request came to, never one in the body: it says the application.
    const host = requestHost(request) ?? new URL(request.url).host
    await userSignUps.request({ ...body as UserSignUpRequestInput, host })
    return new Response(null, { status: 204 })
  }, { public: true, rateLimit: { limit: requests, by: 'ip' } })
  return { one: router.group('/user-sign-ups/:userSignUpId') }
}
