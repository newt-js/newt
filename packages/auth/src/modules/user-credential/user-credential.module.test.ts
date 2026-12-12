import { DuplicateValue }             from '@newt-js/core'
import type { TestContext }           from '@newt-js/core/application/testing'
import { testContext }                from '@newt-js/core/application/testing'
import { MemoryCluster }              from '@newt-js/core/cluster/memory'
import { SqliteDatabase }             from '@newt-js/core/database/sqlite'
import { HttpRouter }                 from '@newt-js/core/http'
import { afterEach }                  from 'bun:test'
import { beforeEach }                 from 'bun:test'
import { expect }                     from 'bun:test'
import { spyOn }                      from 'bun:test'
import { test }                       from 'bun:test'
import { join }                       from 'node:path'
import { ZodError }                   from 'zod'
// --------------------------------------------------------
import { Auth_Context }               from '../../auth.context'
import type { Application_Module }    from '../application'
import { UserNotFound }               from '../user'
import { InvalidUserEmailLink }       from '../user-email-link'
import { InvalidReturnTo }            from './errors/invalid-return-to'
import { SetupClosed }                from './errors/setup-closed'
import { UnknownClient }              from './errors/unknown-client'
import { UserCredential }             from './user-credential'
import type { UserCredential_Module } from './user-credential.module'
import { UserCredential_Repository }  from './user-credential.repository'
import { UserCredentialKind }         from './value-objects/user-credential-kind'
import { UserId }                     from './value-objects/user-id'

const MIGRATIONS = join(import.meta.dir, '../../migrations')
/** auth's own application, which the first migration creates. */
const AUTH = '01a1f4f7-41e3-755d-adb7-298eb0bc0198'
const PASSWORD = 'correct horse battery staple'

const HOME = 'https://backoffice.test/'

let context: TestContext
let router: HttpRouter
let credentials: UserCredential_Module
let applications: Application_Module
let composed: Auth_Context
let stored: UserCredential_Repository
let userId: string
/** Whether the router's caller has a session: the setup is asked for before anyone has. */
let signedIn: boolean

beforeEach(async () => {
  const database = await SqliteDatabase.open({
    path: ':memory:',
    migrations: MIGRATIONS,
  })
  const cluster = new MemoryCluster()
  context = testContext({ name: 'auth', cluster, database })
  router = new HttpRouter({ prefix: '/auth/api', database })
  signedIn = true
  router.authenticateWith(async () => signedIn ? { userId: 'tester' } : null)
  composed = Auth_Context.initialize(context.base, router)
  credentials = composed['userCredential']
  applications = composed['application']
  stored = new UserCredential_Repository(context.base, { user: composed['user'] })
  userId = await savedUser()
})

afterEach(() => context.close())

/** A row of user's table, as this test writes it. */
type UserRow = {
  id: string,
  version: number,
  applicationId: string,
  email: string,
  emailVerified: boolean,
  name: string,
  createdAt: string,
  updatedAt: string,
}

/** Users are born by use cases still to come: here, a row of its table. */
async function savedUser(
  applicationId = AUTH,
  email = 'ana@example.com',
): Promise<string> {
  const id = Bun.randomUUIDv7()
  const now = new Date().toISOString()
  await context.base.database.records<UserRow>('user').insert({
    id,
    applicationId,
    email,
    emailVerified: false,
    name: 'Ana',
    createdAt: now,
    updatedAt: now,
  })
  return id
}

async function passwordsOf(user: string): Promise<UserCredential[]> {
  return stored.find({ userId: new UserId(user), kind: UserCredentialKind.password })
}

test('keeps a hash of the password, never the password', async () => {
  await credentials.setPassword({ userId, password: PASSWORD })

  const [password] = await passwordsOf(userId)
  expect(password!.secretHash).not.toContain(PASSWORD)
  expect(await Bun.password.verify(PASSWORD, password!.secretHash!)).toBe(true)
  expect(password!.toDTO()).not.toHaveProperty('secretHash')
})

test('verifies the password it was given, and no other', async () => {
  await credentials.setPassword({ userId, password: PASSWORD })

  const right = { userId, password: PASSWORD }
  expect(await credentials.verify(right)).toBe(true)
  const wrong = { userId, password: 'Correct horse battery staple' }
  expect(await credentials.verify(wrong)).toBe(false)
})

test('a user with no password verifies none', async () => {
  const any = { userId, password: PASSWORD }
  expect(await credentials.verify(any)).toBe(false)
})

test('a new password takes the place of the old one', async () => {
  await credentials.setPassword({ userId, password: PASSWORD })
  await credentials.setPassword({ userId, password: 'another pass phrase' })

  expect(await passwordsOf(userId)).toHaveLength(1)
  const old = { userId, password: PASSWORD }
  expect(await credentials.verify(old)).toBe(false)
  const current = { userId, password: 'another pass phrase' }
  expect(await credentials.verify(current)).toBe(true)
})

test('a user has one password at most, whatever saves it', async () => {
  const user = await composed['user'].get(userId)
  const first = UserCredential.password({ user, secretHash: 'a' })
  const second = UserCredential.password({ user, secretHash: 'b' })
  await stored.persist(first)

  await expect(stored.persist(second)).rejects.toThrow(DuplicateValue)
})

test('refuses a password too short, and a user it does not have', async () => {
  const short = credentials.setPassword({ userId, password: 'short' })
  await expect(short).rejects.toThrow(ZodError)
  const nobody = { userId: Bun.randomUUIDv7(), password: PASSWORD }
  const noUser = credentials.setPassword(nobody)
  await expect(noUser).rejects.toThrow(UserNotFound)
})

test('tells what it creates without its secret', async () => {
  const told: unknown[] = []
  context.base.bus.subscribe('userCredential.created', event => {
    told.push(event)
  })

  await credentials.setPassword({ userId, password: PASSWORD })
  await context.settle()

  expect(told).toHaveLength(1)
  expect(JSON.stringify(told)).toContain(userId)
  expect(JSON.stringify(told)).not.toContain('secretHash')
  expect(JSON.stringify(told)).not.toContain('$argon2')
})

test('the setup gives the first admin of auth its password, once', async () => {
  await credentials.setFirstAdminPassword({ userId, password: PASSWORD })

  expect(await credentials.verify({ userId, password: PASSWORD })).toBe(true)
  const again = { userId, password: 'another pass phrase' }
  const closed = credentials.setFirstAdminPassword(again)
  await expect(closed).rejects.toThrow(SetupClosed)
})

test('the setup gives no password to a user of another application', async () => {
  const backOffice = await applications.create({ name: 'Back office', homeUrl: HOME })
  const abel = await savedUser(backOffice.id)

  const given = { userId: abel, password: PASSWORD }
  const closed = credentials.setFirstAdminPassword(given)
  await expect(closed).rejects.toThrow(SetupClosed)
})

test('the setup closes once an admin of auth has a password', async () => {
  await credentials.setPassword({ userId, password: PASSWORD })
  const another = await savedUser(AUTH, 'eva@example.com')

  const given = { userId: another, password: PASSWORD }
  const closed = credentials.setFirstAdminPassword(given)
  await expect(closed).rejects.toThrow(SetupClosed)
})

test('two setups at once give a password to a single admin', async () => {
  const another = await savedUser(AUTH, 'eva@example.com')
  const setups = [userId, another].map(each => credentials.setFirstAdminPassword({ userId: each, password: PASSWORD }))

  const done = await Promise.allSettled(setups)

  expect(done.filter(each => each.status === 'fulfilled')).toHaveLength(1)
})

test('the setup says where it is: an admin to create, its password to give, then done; and where to sign in after', async () => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test:3000'
  const signIn = 'http://auth.test:3000/sign-in'
  await context.base.database.records('user').delete(userId, 1)
  expect(await credentials.setupStep()).toEqual({ step: 'admin', signIn })

  const admin = await composed['user'].createFirstAdmin({ email: 'angel@example.com', name: 'Angel' })
  expect(await credentials.setupStep()).toEqual({ step: 'password', admin, signIn })

  await credentials.setFirstAdminPassword({ userId: admin.id, password: PASSWORD })
  expect(await credentials.setupStep()).toEqual({ step: 'done', signIn })
})

test('who has not signed in may ask where the setup is: no one can sign in before it is done', async () => {
  signedIn = false

  const response = await router.answer(new Request('http://backend.test/auth/api/setup'))

  expect(response?.status).toBe(200)
  expect(await response?.json()).toMatchObject({ step: 'password', admin: { id: userId } })
})

test('no route reads the credentials: the one there only sets a password from a link', async () => {
  const url = 'http://backend.test/auth/api/user-credentials'
  const response = await router.answer(new Request(url))
  expect(response?.status).toBe(405)
})

/** Abel, given access to backoffice, and the token of the link in its email. */
async function abelWithLink(): Promise<{ abelId: string, token: string }> {
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })
  const abel = await composed['user'].grantAccess({ applicationId: backoffice.id, email: 'abel@example.com', name: 'Abel' })
  await context.settle()
  return { abelId: abel.id, token: context.email.sent[0]!.text.split('#token=')[1]! }
}

function setFromLink(token: string, password = PASSWORD) {
  return router.answer(new Request('http://backend.test/auth/api/user-credentials', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, password }),
  }))
}

test('the link of an access email sets the first password, and proves the email', async () => {
  const { abelId, token } = await abelWithLink()

  const set = await setFromLink(token)

  expect(set?.status).toBe(201)
  expect(await set?.json()).toEqual({ email: 'abel@example.com' })
  // At once: its page signs in with it, and what panel is told must be true already.
  expect(await composed['user'].get(abelId)).toMatchObject({ emailVerified: true })
  await context.settle()

  expect(await credentials.verify({ userId: abelId, password: PASSWORD })).toBe(true)
  expect(await composed['user'].get(abelId)).toMatchObject({ emailVerified: true })
})

test('the link works once: the second time, whoever has it, it is refused', async () => {
  const { abelId, token } = await abelWithLink()
  await setFromLink(token)
  await context.settle()

  expect((await setFromLink(token, 'another pass phrase'))?.status).toBe(400)
  const again = credentials.setPasswordFromEmailLink({ token, password: 'another pass phrase' })
  await expect(again).rejects.toThrow(InvalidUserEmailLink)
  expect(await credentials.verify({ userId: abelId, password: PASSWORD })).toBe(true)
})

test('two tries at once with one link set a single password', async () => {
  const { abelId, token } = await abelWithLink()

  const tries = ['first pass phrase', 'second pass phrase'].map(password => credentials.setPasswordFromEmailLink({ token, password }))
  const done = await Promise.allSettled(tries)

  expect(done.filter(each => each.status === 'fulfilled')).toHaveLength(1)
  expect(await passwordsOf(abelId)).toHaveLength(1)
})

test('a link expires in three days, and a wrong one tells nothing', async () => {
  const { token } = await abelWithLink()

  expect((await setFromLink('not a token'))?.status).toBe(400)
  expect((await setFromLink('a'.repeat(500)))?.status).toBe(400)
  context.clock.advance(3 * 24 * 60 * 60 * 1000)
  expect((await setFromLink(token))?.status).toBe(400)
})

test('a password too short spends no link', async () => {
  const { token } = await abelWithLink()

  expect((await setFromLink(token, 'short'))?.status).toBe(400)
  expect((await setFromLink(token))?.status).toBe(201)
})

test('the email is verified even if verifying fails once: the link is spent in a step of its own, which is not run again', async () => {
  const { abelId, token } = await abelWithLink()
  const users = composed['user']
  const verifyEmail = users.verifyEmail.bind(users)
  let tries = 0
  spyOn(users, 'verifyEmail').mockImplementation(async id => {
    tries++
    if (tries === 1) {
throw new Error('down for a moment')
}
    return verifyEmail(id)
  })

  await credentials.setPasswordFromEmailLink({ token, password: PASSWORD })
  for (let each = 0; each < 5; each++) {
    await context.settle()
    context.clock.advance(10 * 60 * 1000)
  }

  expect(await users.get(abelId)).toMatchObject({ emailVerified: true })
})

const PANEL_HOST = 'panel.auth.test:3000'
const RETURN_TO = `http://${PANEL_HOST}/auth/api/oauth-authorizations/authorize?client_id=x&state=y`

/** Panel, closed to sign-ups, and the client its backend proves itself with. */
async function panelClient() {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test:3000'
  const panel = await applications.create({ name: 'Panel', homeUrl: 'https://panel.test/' })
  const { client, secret } = await composed['applicationClient'].register({ applicationId: panel.id, name: 'backend', redirectUris: ['https://panel.test/callback'] })
  return { panelId: panel.id, clientId: client.id, clientSecret: secret }
}

type Proof = { clientId: string, clientSecret: string }

/** Where auth says to send the browser of an email, as panel's backend asks. */
async function entrance({ clientId, clientSecret }: Proof, body: object): Promise<Response> {
  signedIn = false
  const authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`
  return (await router.answer(new Request(`http://${PANEL_HOST}/auth/api/user-credentials/entrance`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization },
    body: JSON.stringify(body),
  })))!
}

async function entranceAddress(proof: Proof, email: string): Promise<URL> {
  const response = await entrance(proof, { email, returnTo: RETURN_TO })
  expect(response.status).toBe(200)
  return new URL((await response.json() as { redirectTo: string }).redirectTo)
}

function setWithName(address: URL, name?: string) {
  const token = new URLSearchParams(address.hash.slice(1)).get('token')!
  return router.answer(new Request('http://backend.test/auth/api/user-credentials', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, password: PASSWORD, ...name === undefined ? {} : { name } }),
  }))
}

test('who has no account gets one, proved, and where to choose its name and password, without an email', async () => {
  const proof = await panelClient()

  const address = await entranceAddress(proof, ' Luis@Example.com ')
  await context.settle()

  expect(`${address.origin}${address.pathname}`).toBe(`http://${PANEL_HOST}/access`)
  expect(address.searchParams.get('return_to')).toBe(RETURN_TO)
  expect(new URLSearchParams(address.hash.slice(1)).get('email')).toBe('luis@example.com')
  const users = await composed['user'].find({ applicationId: proof.panelId })
  expect(users).toMatchObject([{ email: 'luis@example.com', emailVerified: true, name: 'luis' }])
  expect(context.email.sent).toEqual([])
  expect((await setWithName(address, ' Luis '))?.status).toBe(201)
  expect(await composed['user'].get(users[0]!.id)).toMatchObject({ name: 'Luis' })
  expect(await credentials.verify({ userId: users[0]!.id, password: PASSWORD })).toBe(true)
})

test('who has a password goes to sign in: no one else\'s word replaces it, nor changes the user', async () => {
  const proof = await panelClient()
  const ana = await savedUser(proof.panelId, 'ana@example.com')
  await credentials.setPassword({ userId: ana, password: PASSWORD })
  const before = await composed['user'].get(ana)

  const address = await entranceAddress(proof, 'ana@example.com')

  expect(address.href).toBe(RETURN_TO)
  expect(await composed['user'].get(ana)).toEqual(before)
})

test('who signed up and never set a password sets it here, and the links sent before stop working', async () => {
  const proof = await panelClient()
  const first = await entranceAddress(proof, 'luis@example.com')

  const second = await entranceAddress(proof, 'luis@example.com')

  expect((await setWithName(first))?.status).toBe(400)
  expect((await setWithName(second))?.status).toBe(201)
  expect(await composed['user'].find({ applicationId: proof.panelId })).toHaveLength(1)
})

test('only a client of that application, with its secret', async () => {
  const proof = await panelClient()
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })
  const other = await composed['applicationClient'].register({ applicationId: backoffice.id, name: 'backend', redirectUris: ['https://backoffice.test/callback'] })
  const strangers = [
    { ...proof, clientSecret: 'guessed' },
    { ...proof, clientId: 'not an id' },
    { clientId: '', clientSecret: '' },
    { clientId: other.client.id, clientSecret: other.secret },
  ]

  for (const stranger of strangers) {
    expect((await entrance(stranger, { email: 'luis@example.com', returnTo: RETURN_TO })).status).toBe(401)
  }
  // Its proof is the header's, whatever the body says.
  expect((await entrance({ clientId: '', clientSecret: '' }, { ...proof, email: 'luis@example.com', returnTo: RETURN_TO })).status).toBe(401)
  const unknown = credentials.entrance({ ...proof, clientSecret: 'guessed', host: PANEL_HOST, email: 'luis@example.com', returnTo: RETURN_TO })
  await expect(unknown).rejects.toThrow(UnknownClient)
  expect(await composed['user'].find({ applicationId: proof.panelId })).toEqual([])
})

test('it goes on only to the sign-in of its own application', async () => {
  const proof = await panelClient()
  for (const returnTo of ['https://evil.test/', 'http://auth.test:3000/auth/api/oauth-authorizations/authorize?x=1', `http://${PANEL_HOST}/auth/api/oauth-authorizations/authorize.evil`]) {
    expect((await entrance(proof, { email: 'luis@example.com', returnTo })).status).toBe(400)
  }
  const elsewhere = credentials.entrance({ ...proof, host: PANEL_HOST, email: 'luis@example.com', returnTo: 'https://evil.test/' })
  await expect(elsewhere).rejects.toThrow(InvalidReturnTo)
})
