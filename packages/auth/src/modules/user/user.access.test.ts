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
import { SignInNotCompleted }   from '../sign-in-session'
import { InvalidUserEmailLink } from '../user-email-link'
import { UserHasNoAccess }      from './errors/user-has-no-access'

const MIGRATIONS = join(import.meta.dir, '../../migrations')
const JSON_HEADERS = { 'content-type': 'application/json' }

let context: TestContext
let router: HttpRouter
let composed: Auth_Context
let panel: ApplicationDTO
/** Who calls: an admin of auth, or no one. */
let caller: string | null

beforeEach(async () => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test'
  const database = await SqliteDatabase.open({
    path: ':memory:',
    migrations: MIGRATIONS,
  })
  const cluster = new MemoryCluster()
  context = testContext({ name: 'auth', cluster, database })
  router = new HttpRouter({ prefix: '/auth/api', database })
  router.authenticateWith(async () => caller === null ? null : { userId: caller })
  composed = Auth_Context.initialize(context.base, router)
  caller = 'admin'
  panel = await openPanel()
})

afterEach(() => context.close())

const HOST = 'panel.auth.test'
const OLD = 'correct horse battery staple'
const NEW = 'another pass phrase'
const EVA = { email: 'eva@example.com', name: 'Eva' }

async function openPanel(): Promise<ApplicationDTO> {
  const { id } = await composed['application'].create({ name: 'Panel', homeUrl: 'https://panel.test/' })
  return composed['application'].update({ id, registration: 'open' })
}

async function grantEva(name = EVA.name) {
  const eva = await composed['user'].grantAccess({ applicationId: panel.id, email: EVA.email, name })
  await context.settle()
  return eva
}

/** Eva, with her password set. */
async function evaInside() {
  const eva = await grantEva()
  await setPassword(lastToken(), OLD)
  context.clock.advance(1000)
  return eva
}

function call(method: string, path: string, body?: unknown, host = HOST) {
  return router.answer(new Request(`http://${host}/auth/api${path}`, { method, headers: JSON_HEADERS, ...body === undefined ? {} : { body: JSON.stringify(body) } }))
}

async function revoke(id: string) {
  context.clock.advance(1000)
  const response = await call('DELETE', `/users/${id}`)
  await context.settle()
  context.clock.advance(1000)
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

function actorOf(token: string) {
  return composed['signInSession'].actorOf({ token, applicationSlug: 'panel' })
}

test('whose access is revoked is out, signs in no more, and is in the list no more', async () => {
  const eva = await evaInside()
  const { token } = await composed['signInSession'].open({ attemptId: await tryPassword(OLD) })

  expect((await revoke(eva.id))?.status).toBe(204)

  expect(await actorOf(token)).toBeNull()
  await expect(tryPassword(OLD)).rejects.toThrow(WrongCredentials)
  const listed = await call('GET', `/users?applicationId=${panel.id}`)
  expect(await listed?.json()).toMatchObject({ items: [], total: 0 })
})

test('its session is worth nothing at once, before any worker ends it', async () => {
  const eva = await evaInside()
  const { token } = await composed['signInSession'].open({ attemptId: await tryPassword(OLD) })

  await call('DELETE', `/users/${eva.id}`)

  expect(await actorOf(token)).toBeNull()
})

test('a sign-in it had finished opens no session', async () => {
  const eva = await evaInside()
  const attemptId = await tryPassword(OLD)
  await revoke(eva.id)

  await expect(composed['signInSession'].open({ attemptId })).rejects.toThrow(SignInNotCompleted)
})

test('its links work no more, and neither a lost password nor a sign-up writes to it', async () => {
  const eva = await grantEva()
  const access = lastToken()
  await revoke(eva.id)
  const sent = context.email.sent.length
  caller = null

  expect((await call('POST', '/user-password-resets', { email: EVA.email }))?.status).toBe(204)
  expect((await call('POST', '/user-sign-ups', EVA))?.status).toBe(204)
  await context.settle()

  await expect(setPassword(access, OLD)).rejects.toThrow(InvalidUserEmailLink)
  expect(context.email.sent).toHaveLength(sent)
  expect(await composed['user'].find({ applicationId: panel.id })).toHaveLength(1)
})

test('no client gets it back by vouching for its email', async () => {
  const eva = await evaInside()
  await revoke(eva.id)

  await expect(composed['user'].proveEmail({ applicationId: panel.id, email: EVA.email })).rejects.toThrow(UserHasNoAccess)
})

test('no new access email is sent to it', async () => {
  const eva = await grantEva()
  await revoke(eva.id)

  expect((await call('POST', '/user-email-links', { userId: eva.id }))?.status).toBe(403)
})

test('given access again, it is the same user, with a new name and another password', async () => {
  const eva = await evaInside()
  await revoke(eva.id)

  const again = await grantEva('Eva G.')

  expect(again).toMatchObject({ id: eva.id, name: 'Eva G.', emailVerified: false, revokedAt: null })
  expect(context.email.sent.at(-1)).toMatchObject({ to: EVA.email, subject: 'You have access to Panel' })
  await expect(tryPassword(OLD)).rejects.toThrow(WrongCredentials)
  await setPassword(lastToken(), NEW)
  await tryPassword(NEW)
  expect(await composed['user'].get(eva.id)).toMatchObject({ emailVerified: true })
})

test('given access again, nothing it had before comes back: its sessions, nor its first link', async () => {
  const eva = await grantEva()
  const first = lastToken()
  await setPassword(first, OLD)
  const { token } = await composed['signInSession'].open({ attemptId: await tryPassword(OLD) })
  await revoke(eva.id)

  await grantEva()

  expect(await actorOf(token)).toBeNull()
  await expect(setPassword(first, OLD)).rejects.toThrow(InvalidUserEmailLink)
})

test('a link sent before it was revoked is spent by the new one', async () => {
  const eva = await grantEva()
  const first = lastToken()
  await revoke(eva.id)

  await grantEva()

  await expect(setPassword(first, OLD)).rejects.toThrow(InvalidUserEmailLink)
  await setPassword(lastToken(), NEW)
})

test('workers that come late leave what it has since it was let in again', async () => {
  const eva = await evaInside()
  await call('DELETE', `/users/${eva.id}`)
  const { revokedAt } = await composed['user'].get(eva.id)
  await context.settle()
  context.clock.advance(1000)
  await grantEva()
  await setPassword(lastToken(), NEW)
  const { token } = await composed['signInSession'].open({ attemptId: await tryPassword(NEW) })

  await composed['userCredential'].delete({ userId: eva.id, setUntil: revokedAt! })
  await composed['signInSession'].endOf({ userId: eva.id, openedUntil: revokedAt! })

  expect(await actorOf(token)).toEqual({ userId: eva.id })
  await tryPassword(NEW)
})

test('revoking twice tells once; no one else is touched', async () => {
  const told: unknown[] = []
  context.base.bus.subscribe('user.accessRevoked', event => {
    told.push(event.payload)
  })
  const eva = await evaInside()
  await composed['user'].grantAccess({ applicationId: panel.id, email: 'ana@example.com', name: 'Ana' })
  await revoke(eva.id)

  expect((await revoke(eva.id))?.status).toBe(204)

  expect(told).toEqual([{ id: eva.id, applicationId: panel.id, revokedAt: expect.any(String) }])
  expect(await composed['user'].find({ applicationId: panel.id, revokedAt: null })).toMatchObject([{ name: 'Ana' }])
})

test('the same email in another application keeps its access', async () => {
  const eva = await evaInside()
  const shop = await composed['application'].create({ name: 'Shop', homeUrl: 'https://shop.test/' })
  await composed['user'].grantAccess({ applicationId: shop.id, ...EVA })

  await revoke(eva.id)

  expect(await composed['user'].find({ applicationId: shop.id, revokedAt: null })).toHaveLength(1)
})

test('no admin revokes its own access, nor whom does not exist, nor does anyone without a session', async () => {
  const eva = await grantEva()
  caller = eva.id
  expect((await call('DELETE', `/users/${eva.id}`))?.status).toBe(409)
  caller = 'admin'
  expect((await call('DELETE', `/users/${Bun.randomUUIDv7()}`))?.status).toBe(404)
  caller = null
  expect((await call('DELETE', `/users/${eva.id}`))?.status).toBe(401)
})
