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

const HOME = 'https://panel.test/'
const PASSWORD = 'correct horse battery staple'
const EVA = { email: 'eva@example.com', name: 'Eva' }

async function openPanel(): Promise<ApplicationDTO> {
  const panel = await composed['application'].create({ name: 'Panel', homeUrl: HOME })
  return composed['application'].update({ id: panel.id, registration: 'open' })
}

function signUp(body: unknown, host = 'panel.auth.test') {
  return router.answer(new Request(`http://${host}/auth/api/user-sign-ups`, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) }))
}

function usersOf(application: ApplicationDTO) {
  return composed['user'].find({ applicationId: application.id })
}

function tokenSent(index: number): string {
  return /#token=([\w-]+)/.exec(context.email.sent[index]!.text)![1]!
}

async function setPassword(token: string) {
  await composed['userCredential'].setPasswordFromEmailLink({ token, password: PASSWORD })
  await context.settle()
}

test('who signs up to an open application gets an email, sets its password with it, and signs in', async () => {
  const panel = await openPanel()

  expect((await signUp({ email: ' Eva@Example.com ', name: ' Eva ' }))?.status).toBe(204)
  await context.settle()

  expect(await usersOf(panel)).toMatchObject([{ ...EVA, emailVerified: false }])
  expect(context.email.sent).toMatchObject([{ to: 'eva@example.com', subject: 'Finish creating your account in Panel' }])
  expect(context.email.sent[0]!.text).toContain('http://panel.auth.test/access#token=')
  await setPassword(tokenSent(0))
  expect(await usersOf(panel)).toMatchObject([{ email: 'eva@example.com', emailVerified: true }])
  const attempt = await composed['signInAttempt'].start({ host: 'panel.auth.test', email: 'eva@example.com' })
  expect(await composed['signInAttempt'].answerStep({ attemptId: attempt.id, step: 'password', answer: PASSWORD })).toMatchObject({ completed: true })
})

test('who signs up again before setting its password gets a new link, and only that one works', async () => {
  const panel = await openPanel()
  await signUp(EVA)
  await context.settle()

  await signUp({ ...EVA, name: 'Someone else' })
  await context.settle()

  expect(context.email.sent).toHaveLength(2)
  expect(await usersOf(panel)).toMatchObject([EVA])
  await expect(setPassword(tokenSent(0))).rejects.toThrow(InvalidUserEmailLink)
  await setPassword(tokenSent(1))
})

test('who already has an account is told so by email, with no link to set a password', async () => {
  const panel = await openPanel()
  await signUp(EVA)
  await context.settle()
  await setPassword(tokenSent(0))

  expect((await signUp(EVA))?.status).toBe(204)
  await context.settle()

  expect(context.email.sent[1]).toMatchObject({ to: 'eva@example.com', from: { name: 'Panel' }, subject: 'You already have an account in Panel' })
  expect(context.email.sent[1]!.text).toContain('http://panel.auth.test/sign-in')
  expect(context.email.sent[1]!.text).not.toContain('token')
  expect(await usersOf(panel)).toHaveLength(1)
})

test('who was given access and signs up before using its email gets a new link', async () => {
  const panel = await openPanel()
  await composed['user'].grantAccess({ applicationId: panel.id, ...EVA })
  await context.settle()

  await signUp(EVA)
  await context.settle()

  expect(context.email.sent.map(each => each.subject)).toEqual(['You have access to Panel', 'Finish creating your account in Panel'])
  expect(await usersOf(panel)).toHaveLength(1)
})

test('two sign-ups at once with one email make one user', async () => {
  const panel = await openPanel()

  await Promise.all([signUp(EVA), signUp(EVA)])
  await context.settle()

  expect(await usersOf(panel)).toHaveLength(1)
  expect(context.email.sent.length).toBeGreaterThan(0)
})

test('the same email signs up to each application apart', async () => {
  await openPanel()
  const shop = await composed['application'].create({ name: 'Shop', homeUrl: HOME })
  await composed['application'].update({ id: shop.id, registration: 'open' })

  await signUp(EVA)
  await signUp(EVA, 'shop.auth.test')
  await context.settle()

  expect(context.email.sent.map(each => each.subject)).toEqual(['Finish creating your account in Panel', 'Finish creating your account in Shop'])
})

test('the answer never tells whether the email is known, nor the emails what was typed as a name', async () => {
  await openPanel()
  const unknown = await signUp({ ...EVA, name: 'Win a prize at evil.test' })
  await context.settle()
  const known = await signUp({ ...EVA, name: 'Win a prize at evil.test' })
  await context.settle()

  expect([unknown?.status, await unknown?.text()]).toEqual([known?.status, await known?.text()])
  expect(JSON.stringify(context.email.sent)).not.toContain('evil.test')
})

test('its event tells its id, and nothing of who signs up', async () => {
  const told: unknown[] = []
  context.base.bus.subscribe('userSignUp.created', event => {
    told.push(event.payload)
  })
  await openPanel()

  await signUp(EVA)
  await context.settle()

  expect(told).toEqual([{ id: expect.any(String) }])
})

test('a closed application takes no sign-ups, and auth neither', async () => {
  const backoffice = await composed['application'].create({ name: 'Backoffice', homeUrl: HOME })

  expect((await signUp(EVA, 'backoffice.auth.test'))?.status).toBe(403)
  expect((await signUp(EVA, 'auth.test'))?.status).toBe(403)
  await context.settle()
  expect(await usersOf(backoffice)).toEqual([])
  expect(context.email.sent).toEqual([])
})

test('the application is the one of the host, whatever the body says', async () => {
  await openPanel()
  await composed['application'].create({ name: 'Backoffice', homeUrl: HOME })

  expect((await signUp({ ...EVA, host: 'panel.auth.test' }, 'backoffice.auth.test'))?.status).toBe(403)
  expect((await signUp(EVA, 'none.auth.test'))?.status).toBe(404)
})

const MALFORMED: unknown[] = [{ ...EVA, email: 'eva' }, { ...EVA, name: '  ' }, { email: EVA.email }, {}]

test.each(MALFORMED)('refuses %p', async body => {
  await openPanel()
  expect((await signUp(body))?.status).toBe(400)
})

test('an email is written to a few times at most, whoever asks', async () => {
  await openPanel()
  const statuses = []
  for (let each = 0; each < 4; each++) {
    statuses.push((await signUp(EVA))?.status)
  }

  expect(statuses).toEqual([204, 204, 204, 429])
  expect((await signUp({ ...EVA, email: 'ana@example.com' }))?.status).toBe(204)
})

test('no route reads the sign-ups', async () => {
  const response = await router.answer(new Request('http://panel.auth.test/auth/api/user-sign-ups'))
  expect(response?.status).toBe(405)
})
