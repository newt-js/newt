import type { TestContext } from '@newt-js/core/application/testing'
import { testContext }      from '@newt-js/core/application/testing'
import { MemoryCluster }    from '@newt-js/core/cluster/memory'
import { SqliteDatabase }   from '@newt-js/core/database/sqlite'
import { HttpRouter }       from '@newt-js/core/http'
import { afterEach }        from 'bun:test'
import { beforeEach }       from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { join }             from 'node:path'
// --------------------------------------------------------
import { Auth_Context }     from '../auth.context'
import type { OidcClient }  from './oidc-client'
import { oidcClient }       from './oidc-client'

const MIGRATIONS = join(import.meta.dir, '../migrations')
const ISSUER = 'http://backoffice.auth.test/auth/api'
const CALLBACK = 'http://localhost:4000/sign-in-sessions/callback'
const SIGNED_OUT = 'http://localhost:4000/'
const PASSWORD = 'correct horse battery staple'

let context: TestContext
let router: HttpRouter
let composed: Auth_Context
let backofficeId: string
let registered: { id: string, secret: string }
let client: OidcClient

/** auth answers in this process: the client's requests go to its router, never to the network. */
async function answer(request: Request): Promise<Response> {
  return await router.answer(request) ?? new Response(null, { status: 404 })
}

function clientOf(settings: Partial<Parameters<typeof oidcClient>[0]> = {}): OidcClient {
  return oidcClient({
    issuer: ISSUER,
    clientId: registered.id,
    clientSecret: registered.secret,
    redirectUri: CALLBACK,
    postLogoutRedirectUri: SIGNED_OUT,
    fetch: answer,
    ...settings,
  })
}

beforeEach(async () => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test'
  Bun.env.AUTH_SIGNING_KEYS_SECRET = Buffer.alloc(32, 7).toString('base64url')
  const database = await SqliteDatabase.open({ path: ':memory:', migrations: MIGRATIONS })
  context = testContext({ name: 'auth', cluster: new MemoryCluster(), database })
  router = new HttpRouter({ prefix: '/auth/api', database })
  router.authenticateWith(async () => null)
  composed = Auth_Context.initialize(context.base, router)
  await composed['oauthSigningKey'].ensureActiveKey()
  backofficeId = (await composed['application'].create({ name: 'Backoffice', homeUrl: 'https://backoffice.test/' })).id
  const { client: made, secret } = await composed['applicationClient'].register({
    applicationId: backofficeId,
    name: 'Backoffice backend',
    redirectUris: [CALLBACK],
    postLogoutRedirectUris: [SIGNED_OUT],
  })
  registered = { id: made.id, secret }
  client = clientOf()
})

afterEach(() => context.close())

/** Abel, with access to backoffice and its password: the cookie of its session at auth once it signed in. */
async function abelAtAuth(): Promise<{ abelId: string, cookie: string }> {
  const abel = await composed['user'].grantAccess({ applicationId: backofficeId, email: 'abel@example.com', name: 'Abel' })
  await composed['userCredential'].setPassword({ userId: abel.id, password: PASSWORD })
  const attempts = composed['signInAttempt']
  const started = await attempts.start({ host: 'backoffice.auth.test', email: 'abel@example.com' })
  await attempts.answerStep({ attemptId: started.id, step: 'password', answer: PASSWORD })
  const { token } = await composed['signInSession'].open({ attemptId: started.id })
  return { abelId: abel.id, cookie: `__Host-session_backoffice=${token}` }
}

/** The browser goes where the client sent it, signed in at auth, and comes back with the query auth gives. */
async function backFromAuth(redirectTo: string, cookie: string): Promise<Record<string, string>> {
  const response = await answer(new Request(redirectTo, { headers: { cookie } }))
  expect(response.status).toBe(302)
  const location = new URL(response.headers.get('location')!)
  expect(`${location.origin}${location.pathname}`).toBe(CALLBACK)
  return Object.fromEntries(location.searchParams)
}

test('the whole sign-in: to auth and back, and who signed in, with where to go', async () => {
  const { abelId, cookie } = await abelAtAuth()
  const now = context.clock.now()

  const started = await client.start({ returnTo: '/workspaces?page=2', now })
  const query = await backFromAuth(started.redirectTo, cookie)
  const signedIn = await client.finish({ query, pending: started.pending, now })

  expect(started.maxAgeSeconds).toBe(600)
  expect(new URL(started.redirectTo).searchParams.get('code_challenge_method')).toBe('S256')
  expect(started.redirectTo).not.toContain(started.pending)
  expect(signedIn).toMatchObject({
    user: { id: abelId, email: 'abel@example.com', emailVerified: false, name: 'Abel' },
    returnTo: '/workspaces?page=2',
  })
  expect(signedIn!.idToken.split('.')).toHaveLength(3)
})

test('a login_hint goes to auth, and a place of another site to go back to is the context\'s home', async () => {
  const { cookie } = await abelAtAuth()
  const now = context.clock.now()

  const started = await client.start({ returnTo: '//evil.test/x', loginHint: 'abel@example.com', now })
  const signedIn = await client.finish({ query: await backFromAuth(started.redirectTo, cookie), pending: started.pending, now })

  expect(new URL(started.redirectTo).searchParams.get('login_hint')).toBe('abel@example.com')
  expect(signedIn?.returnTo).toBe('/')
})

test('without its cookie, with another state, or with a cookie anyone touched, no one signs in', async () => {
  const { cookie } = await abelAtAuth()
  const now = context.clock.now()
  const started = await client.start({ now })
  const query = await backFromAuth(started.redirectTo, cookie)
  const touched = `${started.pending.slice(0, -2)}${started.pending.endsWith('A') ? 'BB' : 'AA'}`
  const another = await client.start({ now })

  expect(await client.finish({ query, pending: null, now })).toBeNull()
  expect(await client.finish({ query, pending: touched, now })).toBeNull()
  expect(await client.finish({ query, pending: another.pending, now })).toBeNull()
  expect(await client.finish({ query: { ...query, state: 'another' }, pending: started.pending, now })).toBeNull()
})

test('a pending sign-in is of one client: another\'s, even of the same secret, signs no one in', async () => {
  const { cookie } = await abelAtAuth()
  const now = context.clock.now()
  const ofAnother = clientOf({ clientId: Bun.randomUUIDv7() })
  const started = await ofAnother.start({ now })
  const query = await backFromAuth(started.redirectTo.replace(/client_id=[^&]+/, `client_id=${registered.id}`), cookie)

  expect(await client.finish({ query, pending: started.pending, now })).toBeNull()
})

test('a sign-in expires in ten minutes', async () => {
  const { cookie } = await abelAtAuth()
  const now = context.clock.now()
  const started = await client.start({ now })
  const query = await backFromAuth(started.redirectTo, cookie)

  expect(await client.finish({ query, pending: started.pending, now: new Date(now.getTime() + 10 * 60 * 1000) })).toBeNull()
})

test('a code of another issuer, an error, or a code spent already sign no one in', async () => {
  const { cookie } = await abelAtAuth()
  const now = context.clock.now()
  const started = await client.start({ now })
  const query = await backFromAuth(started.redirectTo, cookie)

  expect(await client.finish({ query: { ...query, iss: 'http://auth.test/auth/api' }, pending: started.pending, now })).toBeNull()
  expect(await client.finish({ query: { ...query, error: 'access_denied' }, pending: started.pending, now })).toBeNull()
  expect(await client.finish({ query, pending: started.pending, now })).not.toBeNull()
  expect(await client.finish({ query, pending: started.pending, now })).toBeNull()
})

test('a client with a wrong secret gets no id_token', async () => {
  const { cookie } = await abelAtAuth()
  const now = context.clock.now()
  const wrong = clientOf({ clientSecret: 'not its secret' })
  const started = await wrong.start({ now })

  expect(await wrong.finish({ query: await backFromAuth(started.redirectTo, cookie), pending: started.pending, now })).toBeNull()
})

test('a logout token auth signed for this client says who signs out, and until when; an id_token does not', async () => {
  const { abelId, cookie } = await abelAtAuth()
  const now = context.clock.now()
  const received: string[] = []
  const server = Bun.serve({
    port: 0,
    fetch: async request => {
      received.push(new URLSearchParams(await request.text()).get('logout_token') ?? '')
      return new Response(null)
    },
  })
  await composed['applicationClient'].update({ id: registered.id, backchannelLogoutUri: `http://localhost:${server.port}/logout` })
  const started = await client.start({ now })
  const signedIn = await client.finish({ query: await backFromAuth(started.redirectTo, cookie), pending: started.pending, now })

  await composed['oauthAuthorization'].sendLogout({ userId: abelId, signedInUntil: '2026-11-24T10:00:00.500Z' })
  await server.stop(true)

  expect(await client.verifyLogout({ logoutToken: received[0]!, now })).toEqual({ userId: abelId, signedInUntil: new Date('2026-11-24T10:00:00.500Z') })
  expect(await client.verifyLogout({ logoutToken: signedIn!.idToken, now })).toBeNull()
  expect(await clientOf({ clientId: Bun.randomUUIDv7() }).verifyLogout({ logoutToken: received[0]!, now })).toBeNull()
  expect(await client.verifyLogout({ logoutToken: 'not a token', now })).toBeNull()
})

test('signing out goes to auth\'s end_session, with the id_token as the hint, and back to the context', async () => {
  const address = new URL(await client.signOutUrl({ idToken: 'the id token' }))

  expect(`${address.origin}${address.pathname}`).toBe(`${ISSUER}/oauth-authorizations/end-session`)
  expect(Object.fromEntries(address.searchParams)).toEqual({
    id_token_hint: 'the id token',
    client_id: registered.id,
    post_logout_redirect_uri: SIGNED_OUT,
  })
})

test('the configuration of another issuer is refused, and asked again on the next try', async () => {
  const pretender = clientOf({ issuer: 'http://panel.auth.test/auth/api' })

  await expect(pretender.start()).rejects.toThrow('404')
  await composed['application'].create({ name: 'Panel', slug: 'panel', homeUrl: 'https://panel.test/' })
  await expect(pretender.start()).resolves.toMatchObject({ redirectTo: expect.stringContaining('panel.auth.test') })
})
