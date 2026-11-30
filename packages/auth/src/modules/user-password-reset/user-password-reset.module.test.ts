import type { TestContext }     from '@newt-js/core/application/testing'
import { testContext }          from '@newt-js/core/application/testing'
import { MemoryCluster }        from '@newt-js/core/cluster/memory'
import { SqliteDatabase }       from '@newt-js/core/database/sqlite'
import { HttpRouter }           from '@newt-js/core/http'
import { afterEach }            from 'bun:test'
import { beforeEach }           from 'bun:test'
import { expect }               from 'bun:test'
import { test }                 from 'bun:test'
import { join }                 from 'node:path'
// --------------------------------------------------------
import { Auth_Context }         from '../../auth.context'
import type { ApplicationDTO }  from '../application'
import { WrongCredentials }     from '../sign-in-attempt'
import { InvalidUserEmailLink } from '../user-email-link'

const MIGRATIONS = join(import.meta.dir, '../../migrations')
const JSON_HEADERS = { 'content-type': 'application/json' }

let context: TestContext
let router: HttpRouter
let composed: Auth_Context

beforeEach(async () => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test'
  const database = await SqliteDatabase.open({
    path: ':memory:',
    migrations: MIGRATIONS,
  })
  const cluster = new MemoryCluster()
  context = testContext({ name: 'auth', cluster, database })
  router = new HttpRouter({ prefix: '/auth/api', database })
  router.authenticateWith(async () => null)
  composed = Auth_Context.initialize(context.base, router)
})

afterEach(() => context.close())

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const HOST = 'panel.auth.test'
const OLD = 'correct horse battery staple'
const NEW = 'another pass phrase'
const EVA = { email: 'eva@example.com', name: 'Eva' }

let panel: ApplicationDTO

/** Eva, given access to panel, with no password yet. */
async function grantEva() {
  panel = await composed['application'].create({ name: 'Panel', homeUrl: 'https://panel.test/' })
  const eva = await composed['user'].grantAccess({ applicationId: panel.id, ...EVA })
  await context.settle()
  return eva
}

/** Eva, with the password she is to lose. */
async function evaWithPassword() {
  const eva = await grantEva()
  await setPassword(lastToken(), OLD)
  context.clock.advance(DAY)
  return eva
}

function post(path: string, body: unknown, host = HOST) {
  return router.answer(new Request(`http://${host}/auth/api${path}`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) }))
}

async function ask(body: unknown = { email: EVA.email }, host = HOST) {
  const response = await post('/user-password-resets', body, host)
  await context.settle()
  return response
}

function lastToken(): string {
  return /#token=([\w-]+)/.exec(context.email.sent.at(-1)!.text)![1]!
}

async function setPassword(token: string, password: string) {
  await composed['userCredential'].setPasswordFromEmailLink({ token, password })
  await context.settle()
}

async function tryPassword(password: string): Promise<string> {
  const { id } = await composed['signInAttempt'].start({ host: HOST, email: EVA.email })
  await composed['signInAttempt'].answerStep({ attemptId: id, step: 'password', answer: password })
  return id
}

async function openSession(password: string): Promise<string> {
  return (await composed['signInSession'].open({ attemptId: await tryPassword(password) })).token
}

function actorOf(token: string) {
  return composed['signInSession'].actorOf({ token, applicationSlug: 'panel' })
}

test('who lost its password gets an email, chooses another with it, and signs in with that one alone', async () => {
  await evaWithPassword()

  expect((await ask({ email: ' Eva@Example.com ' }))?.status).toBe(204)

  expect(context.email.sent.at(-1)).toMatchObject({ to: 'eva@example.com', from: { name: 'Panel' }, subject: 'Choose a new password for Panel' })
  expect(context.email.sent.at(-1)!.text).toContain('http://panel.auth.test/access#token=')
  expect((await post('/user-credentials', { token: lastToken(), password: NEW }))?.status).toBe(201)
  await expect(tryPassword(OLD)).rejects.toThrow(WrongCredentials)
  await tryPassword(NEW)
})

test('an unknown email answers the same, and no one is written to', async () => {
  await evaWithPassword()
  const known = await ask()
  const sent = context.email.sent.length

  const unknown = await ask({ email: 'nobody@example.com' })

  expect([unknown?.status, await unknown?.text()]).toEqual([known?.status, await known?.text()])
  expect(context.email.sent).toHaveLength(sent)
})

test('a reset is of one application: the same email in another keeps its password', async () => {
  await evaWithPassword()
  await composed['application'].create({ name: 'Shop', homeUrl: 'https://shop.test/' })
  const sent = context.email.sent.length

  await ask({ email: EVA.email }, 'shop.auth.test')

  expect(context.email.sent).toHaveLength(sent)
  await tryPassword(OLD)
})

test('the link works once, even before it is marked as used', async () => {
  await evaWithPassword()
  await ask()
  const token = lastToken()

  await composed['userCredential'].setPasswordFromEmailLink({ token, password: NEW })

  await expect(setPassword(token, OLD)).rejects.toThrow(InvalidUserEmailLink)
  await tryPassword(NEW)
})

test('of two new passwords at once with one link, one is set', async () => {
  await evaWithPassword()
  await ask()
  const token = lastToken()

  const tried = await Promise.allSettled([setPassword(token, NEW), setPassword(token, 'a third pass phrase')])

  expect(tried.filter(each => each.status === 'fulfilled')).toHaveLength(1)
})

test('the link works for an hour', async () => {
  await evaWithPassword()
  await ask()
  context.clock.advance(HOUR)

  await expect(setPassword(lastToken(), NEW)).rejects.toThrow(InvalidUserEmailLink)
  await tryPassword(OLD)
})

test('asking again spends the link sent before', async () => {
  await evaWithPassword()
  await ask()
  const first = lastToken()
  await ask()

  await expect(setPassword(first, NEW)).rejects.toThrow(InvalidUserEmailLink)
  await setPassword(lastToken(), NEW)
})

test('who never set a password sets its first one, with its email verified, and its access link is over', async () => {
  const eva = await grantEva()
  const access = lastToken()
  context.clock.advance(HOUR)
  await ask()

  await setPassword(lastToken(), NEW)

  expect(await composed['user'].get(eva.id)).toMatchObject({ emailVerified: true })
  await expect(setPassword(access, OLD)).rejects.toThrow(InvalidUserEmailLink)
  await tryPassword(NEW)
})

test('the sessions from before the new password are over, and the one it opens goes on', async () => {
  const eva = await evaWithPassword()
  const before = await openSession(OLD)
  context.clock.advance(HOUR)
  await ask()
  context.clock.advance(1000)
  await composed['userCredential'].setPasswordFromEmailLink({ token: lastToken(), password: NEW })
  context.clock.advance(1000)
  const after = await openSession(NEW)

  await context.settle()

  expect(await actorOf(before)).toBeNull()
  expect(await actorOf(after)).toEqual({ userId: eva.id })
})

test('the sessions of others go on', async () => {
  await evaWithPassword()
  const ana = await composed['user'].grantAccess({ applicationId: panel.id, email: 'ana@example.com', name: 'Ana' })
  await context.settle()
  await setPassword(lastToken(), OLD)
  const { id } = await composed['signInAttempt'].start({ host: HOST, email: 'ana@example.com' })
  await composed['signInAttempt'].answerStep({ attemptId: id, step: 'password', answer: OLD })
  const { token } = await composed['signInSession'].open({ attemptId: id })
  context.clock.advance(1000)
  await ask()

  await setPassword(lastToken(), NEW)

  expect(await actorOf(token)).toEqual({ userId: ana.id })
})

test('whom wrong passwords locked out signs in with its new one', async () => {
  await evaWithPassword()
  for (let each = 0; each < 10; each++) {
    await tryPassword('a wrong one').catch(() => undefined)
  }
  await expect(tryPassword(OLD)).rejects.toThrow(WrongCredentials)
  context.clock.advance(1000)
  await ask()

  await setPassword(lastToken(), NEW)

  await tryPassword(NEW)
})

test('its event tells its id, and nothing of who asks', async () => {
  const told: unknown[] = []
  context.base.bus.subscribe('userPasswordReset.created', event => {
    told.push(event.payload)
  })
  await evaWithPassword()

  await ask()

  expect(told).toEqual([{ id: expect.any(String) }])
})

test('the application is the one of the host, whatever the body says', async () => {
  await evaWithPassword()
  expect((await ask({ email: EVA.email, host: HOST }, 'none.auth.test'))?.status).toBe(404)
})

test.each([{ email: 'eva' }, { email: '' }, {}])('refuses %p', async body => {
  await evaWithPassword()
  expect((await ask(body))?.status).toBe(400)
})

test('an email is written to a few times at most, whoever asks', async () => {
  await evaWithPassword()
  const statuses = []
  for (let each = 0; each < 4; each++) {
    statuses.push((await ask())?.status)
  }

  expect(statuses).toEqual([204, 204, 204, 429])
  expect((await ask({ email: 'ana@example.com' }))?.status).toBe(204)
})

test('no route reads the resets', async () => {
  const response = await router.answer(new Request(`http://${HOST}/auth/api/user-password-resets`))
  expect(response?.status).toBe(405)
})
