import type { ContextBase }           from '@newt-js/core/application'
import type { HttpRouter }            from '@newt-js/core/http'
import { bodyOf }                     from '@newt-js/core/http'
import { requestHost }                from '@newt-js/core/http'
// --------------------------------------------------------
import type { UserCredential_Deps }   from './user-credential.deps'
import type { UserCredential_Module } from './user-credential.module'

/** A client's id and secret in a Basic header, each half form-urlencoded first (RFC 6749 §2.3.1); empty when there are none. */
function basicCredentials(request: Request): { clientId: string, clientSecret: string } {
  const [scheme, encoded = ''] = (request.headers.get('authorization') ?? '').split(' ')
  const decoded = scheme?.toLowerCase() === 'basic' ? Buffer.from(encoded, 'base64').toString() : ''
  const colon = decoded.indexOf(':')
  const unescape = (text: string) => decodeURIComponent(text.replaceAll('+', ' '))
  try {
    return { clientId: unescape(decoded.slice(0, Math.max(colon, 0))), clientSecret: unescape(decoded.slice(colon + 1)) }
  } catch {
    return { clientId: '', clientSecret: '' }
  }
}

export function registerUserCredentialRoutes(
  router: HttpRouter,
  credentials: UserCredential_Module,
  { user: users, userEmailLink: userEmailLinks }: UserCredential_Deps,
  rateLimits: ContextBase['rateLimits'],
) {
  // Public ones: each address, a few passwords a minute, so a link or the setup is never guessed at will.
  const passwords = rateLimits.define('userCredential.passwords', { limit: 10, windowMs: 60_000 })
  const rateLimit = { limit: passwords, by: 'ip' as const }
  // Public: where the setup is, before anyone can sign in.
  router.get('/setup', async () => Response.json(await credentials.setupStep()), { public: true })
  router.post('/setup/password', async request => {
    const body = await bodyOf(request)
    await credentials.setFirstAdminPassword(body)
    return new Response(null, { status: 204 })
  }, { public: true, rateLimit })
  // Public: who has the link has no session yet; the link is what lets it in. Its page signs in at once, so the email is
  // verified here too, and not only by the worker that makes sure of it.
  router.post('/user-credentials', async request => {
    const { user, name } = await credentials.setPasswordFromEmailLink(await bodyOf(request))
    await users.verifyEmail(user.id)
    if (name !== null) {
      await users.rename({ id: user.id, name })
    }
    return Response.json({ email: user.email }, { status: 201 })
  }, { public: true, rateLimit })
  // Public: a client's backend proves itself with its secret, as at /token, and not a browser: no origin to check. Each
  // module does its part: whether a password is needed, the user, and the link to choose it.
  const entrances = rateLimits.define('userCredential.entrances', { limit: 300, windowMs: 60_000 })
  router.post('/user-credentials/entrance', async request => {
    const host = requestHost(request) ?? new URL(request.url).host
    const given = await credentials.entrance({ ...await bodyOf(request), ...basicCredentials(request), host })
    if (!given.needsPassword) {
      return Response.json({ redirectTo: given.returnTo })
    }
    const user = await users.proveEmail({ applicationId: given.application.id, email: given.email })
    const { address } = await userEmailLinks.issue({ userId: user.id, returnTo: given.returnTo })
    return Response.json({ redirectTo: address })
  }, { public: true, crossOrigin: true, rateLimit: { limit: entrances, by: 'ip' } })
  return { one: router.group('/setup') }
}
