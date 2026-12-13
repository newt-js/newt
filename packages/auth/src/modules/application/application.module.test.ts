import type { TestContext }        from '@newt-js/core/application/testing'
import { testContext }             from '@newt-js/core/application/testing'
import { MemoryCluster }           from '@newt-js/core/cluster/memory'
import { SqliteDatabase }          from '@newt-js/core/database/sqlite'
import { HttpRouter }              from '@newt-js/core/http'
import { afterEach }               from 'bun:test'
import { beforeEach }              from 'bun:test'
import { expect }                  from 'bun:test'
import { test }                    from 'bun:test'
import { join }                    from 'node:path'
import { ZodError }                from 'zod'
// --------------------------------------------------------
import { Auth_Context }            from '../../auth.context'
import type { Application_Module } from './application.module'
import { ApplicationNotFound }     from './errors/application-not-found'
import { SlugTaken }               from './errors/slug-taken'

const MIGRATIONS = join(import.meta.dir, '../../migrations')
const JSON_HEADERS = { 'content-type': 'application/json' }
const HOME = 'https://backoffice.test/'
const BACK_OFFICE = { slug: 'backoffice', name: 'Back office', homeUrl: HOME }

let context: TestContext
let router: HttpRouter
let composed: Auth_Context
let applications: Application_Module
let signedIn: boolean

beforeEach(async () => {
  const database = await SqliteDatabase.open({
    path: ':memory:',
    migrations: MIGRATIONS,
  })
  const cluster = new MemoryCluster()
  context = testContext({ name: 'auth', cluster, database })
  router = context.base.router
  signedIn = true
  router.authenticateWith(async () => signedIn ? { userId: 'tester' } : null)
  composed = Auth_Context.initialize(context.base)
  applications = composed['application']
})

afterEach(() => context.close())

function call(method: string, path: string, body?: unknown) {
  const url = `http://backend.test${router.prefix}${path}`
  const init = body === undefined
    ? { method }
    : { method, headers: JSON_HEADERS, body: JSON.stringify(body) }
  return router.answer(new Request(url, init))
}

test('auth has its own application from the first migration', async () => {
  expect(await applications.find({ slug: ' AUTH ' })).toMatchObject([
    { slug: 'auth', name: 'auth', registration: 'closed', homeUrl: '/' },
  ])
})

test('creates an application, closed, and reads it back', async () => {
  const created = await applications.create({
    slug: ' BackOffice ',
    name: ' Back office ',
    homeUrl: HOME,
  })

  expect(created).toMatchObject({ ...BACK_OFFICE, registration: 'closed' })
  const read = await applications.get(created.id)
  expect(read).toMatchObject({ id: created.id })
  const found = await applications.find({ slug: 'backoffice' })
  expect(found).toMatchObject([{ id: created.id }])
  const page = await applications.paginate({ slug: 'backoffice' }, { size: 10 })
  expect(page).toMatchObject({ items: [{ id: created.id }], total: 1 })
})

test('refuses a slug another application has', async () => {
  await applications.create(BACK_OFFICE)

  const again = applications.create({ slug: 'backoffice', name: 'Other', homeUrl: HOME })
  await expect(again).rejects.toThrow(SlugTaken)
  const auths = applications.create({ slug: 'auth', name: 'Other', homeUrl: HOME })
  await expect(auths).rejects.toThrow(SlugTaken)
})

test('without a slug, makes one from the name', async () => {
  const created = await applications.create({ name: ' Gestión  Fincas ', homeUrl: HOME })
  expect(created.slug).toBe('gestion-fincas')
})

test('a slug made from a name another has takes the next number', async () => {
  await applications.create({ slug: 'fincas', name: 'Fincas', homeUrl: HOME })
  await applications.create({ slug: 'fincas-2', name: 'Fincas', homeUrl: HOME })

  const third = await applications.create({ name: 'Fincas', homeUrl: HOME })
  expect(third.slug).toBe('fincas-3')
  const slugs = []
  for (let each = 0; each < 10; each++) {
    slugs.push((await applications.create({ name: 'Fincas', homeUrl: HOME })).slug)
  }
  expect(slugs.at(-1)).toBe('fincas-13')
})

test('a name with nothing to keep makes the slug application', async () => {
  const created = await applications.create({ name: '¡¿!?', homeUrl: HOME })
  expect(created.slug).toBe('application')
})

test('a slug made from a long name leaves room for its number', async () => {
  const created = await applications.create({ name: 'a'.repeat(100), homeUrl: HOME })
  expect(created.slug).toBe('a'.repeat(34))
})

const MALFORMED = [' ', 'a', 'back office', 'back_office', '-back', 'back-']

test.each(MALFORMED)('refuses %p as a slug', async slug => {
  const created = applications.create({ slug, name: 'Back office', homeUrl: HOME })
  await expect(created).rejects.toThrow(ZodError)
})

test('refuses a name it cannot keep', async () => {
  const created = applications.create({ slug: 'backoffice', name: '  ', homeUrl: HOME })
  await expect(created).rejects.toThrow(ZodError)
})

test('says there is no application with an id it does not have', async () => {
  const response = await call('GET', `/applications/${Bun.randomUUIDv7()}`)
  expect(response?.status).toBe(404)
})

test.each([
  ['POST', '/applications'],
  ['GET', '/applications'],
  ['GET', `/applications/${Bun.randomUUIDv7()}`],
])('%s %s answers 401 to who has not signed in', async (method, path) => {
  signedIn = false
  const response = await call(method, path)
  expect(response?.status).toBe(401)
})

test('creates one by its route and reads it by another', async () => {
  const posted = await call('POST', '/applications', BACK_OFFICE)
  expect(posted?.status).toBe(201)
  const { id } = await posted!.json() as { id: string }

  const read = await call('GET', `/applications/${id}`)
  expect(await read?.json()).toMatchObject({ id, slug: 'backoffice' })
  const listed = await call('GET', '/applications')
  expect(await listed?.json()).toMatchObject({ total: 2 })
})

test('makes the slug by its route too, and answers with it', async () => {
  const posted = await call('POST', '/applications', { name: 'Back office', homeUrl: HOME })
  expect(posted?.status).toBe(201)
  expect(await posted!.json()).toMatchObject({ slug: 'back-office' })
})

test('answers 409 to a slug that is taken', async () => {
  const taken = { slug: 'auth', name: 'Other', homeUrl: HOME }
  const posted = await call('POST', '/applications', taken)
  expect(posted?.status).toBe(409)
})

test('an application is found by its subdomain, and is at that address', async () => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test:3000'
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })

  const found = await applications.fromHost('Backoffice.Auth.Test:3000')

  expect(found).toEqual({ application: backoffice, url: 'http://backoffice.auth.test:3000' })
})

test('who has not signed in may ask which application is at the subdomain it came to', async () => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test:3000'
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })
  signedIn = false

  const atBackoffice = await router.answer(new Request('http://backoffice.auth.test:3000/auth/api/applications/current'))
  const atNone = await router.answer(new Request('http://panel.auth.test:3000/auth/api/applications/current'))

  expect(atBackoffice?.status).toBe(200)
  expect(await atBackoffice?.json()).toEqual({ application: backoffice, url: 'http://backoffice.auth.test:3000' })
  expect(atNone?.status).toBe(404)
})

test('auth\'s own application is at the host of the base itself, and not at a subdomain of it', async () => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test:3000'

  const found = await applications.fromHost('Auth.Test:3000')

  expect(found).toMatchObject({ application: { slug: 'auth' }, url: 'http://auth.test:3000' })
  await expect(applications.fromHost('auth.auth.test:3000')).rejects.toThrow(ApplicationNotFound)
})

test('auth\'s pages are at each application\'s address, at the root when auth\'s app is', async () => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test'

  expect(await applications.signInUrl('auth')).toBe('http://auth.test/sign-in')
  expect(await applications.accessUrl('ws')).toBe('http://ws.auth.test/access')
})

test.each(['/auth', '/auth/'])('auth\'s pages are in auth\'s app when it is at %p', async app => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test'
  const database = await SqliteDatabase.open({ path: ':memory:', migrations: MIGRATIONS })
  const atPath = testContext({ name: 'auth', cluster: new MemoryCluster(), database })
  const atApp = Auth_Context.initialize(atPath.base, { app })['application']

  expect(await atApp.signInUrl('auth')).toBe('http://auth.test/auth/sign-in')
  expect(await atApp.accessUrl('ws')).toBe('http://ws.auth.test/auth/access')
  await atPath.close()
})

test.each([
  'panel.auth.test:3000',
  'backoffice.auth.test',
  'backoffice.auth.test:3000.evil.test',
  'a.backoffice.auth.test:3000',
  'backoffice.evil.test:3000',
])('no application is at %s', async host => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test:3000'
  await applications.create({ name: 'Backoffice', homeUrl: HOME })

  await expect(applications.fromHost(host)).rejects.toThrow(ApplicationNotFound)
})

test('renames an application, and keeps its slug, whatever the body says', async () => {
  const told: unknown[] = []
  context.base.bus.subscribe('application.renamed', event => {
    told.push(event.payload)
  })
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })

  const renamed = await call('PATCH', `/applications/${backoffice.id}`, { name: ' Back office ', slug: 'other' })

  expect(renamed?.status).toBe(200)
  expect(await renamed!.json()).toMatchObject({ id: backoffice.id, name: 'Back office', slug: 'backoffice' })
  expect(await applications.get(backoffice.id)).toMatchObject({ name: 'Back office', slug: 'backoffice' })
  expect(told).toMatchObject([{ name: 'Back office' }])
})

test('refuses a name it cannot keep, and an application it does not have', async () => {
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })

  expect((await call('PATCH', `/applications/${backoffice.id}`, { name: '  ' }))?.status).toBe(400)
  expect((await call('PATCH', `/applications/${Bun.randomUUIDv7()}`, { name: 'Panel' }))?.status).toBe(404)
})

test('an update says it was updated, always, and what changed besides; and nothing when nothing did', async () => {
  const told: string[] = []
  for (const name of ['application.updated', 'application.renamed', 'application.registration_changed']) {
    context.base.bus.subscribe(name, () => void told.push(name))
  }
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })

  await applications.update({ id: backoffice.id, name: 'Back office', registration: 'open' })
  await applications.update({ id: backoffice.id, name: 'Back office' })

  expect(told).toEqual(['application.updated', 'application.renamed', 'application.registration_changed'])
})

test('an admin opens an application to sign-ups, and closes it again, and says so', async () => {
  const told: unknown[] = []
  context.base.bus.subscribe('application.registration_changed', event => {
    told.push(event.payload)
  })
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })

  const opened = await call('PATCH', `/applications/${backoffice.id}`, { registration: 'open', slug: 'other' })

  expect(opened?.status).toBe(200)
  expect(await opened!.json()).toMatchObject({ registration: 'open', name: 'Backoffice', slug: 'backoffice' })
  await applications.update({ id: backoffice.id, registration: 'closed' })
  expect(await applications.get(backoffice.id)).toMatchObject({ registration: 'closed' })
  expect(told).toMatchObject([{ registration: 'open' }, { registration: 'closed' }])
})

test('auth\'s own application never opens: whoever signed up would be an admin', async () => {
  const [auth] = await applications.find({ slug: 'auth' })

  const opened = await call('PATCH', `/applications/${auth!.id}`, { registration: 'open' })

  expect(opened?.status).toBe(409)
  expect(await applications.get(auth!.id)).toMatchObject({ registration: 'closed' })
})

test('refuses a registration it does not know, an application it does not have, and who has not signed in', async () => {
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })

  expect((await call('PATCH', `/applications/${backoffice.id}`, { registration: 'invite' }))?.status).toBe(400)
  expect((await call('PATCH', `/applications/${Bun.randomUUIDv7()}`, { registration: 'open' }))?.status).toBe(404)
  signedIn = false
  expect((await call('PATCH', `/applications/${backoffice.id}`, { registration: 'open' }))?.status).toBe(401)
})

test('an application has a home, which an admin moves, and says it was updated', async () => {
  const told: string[] = []
  for (const name of ['application.updated', 'application.renamed', 'application.registration_changed']) {
    context.base.bus.subscribe(name, () => void told.push(name))
  }
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })
  expect<string>(backoffice.homeUrl).toBe(HOME)

  const moved = await call('PATCH', `/applications/${backoffice.id}`, { homeUrl: 'https://other.test/start' })

  expect(moved?.status).toBe(200)
  expect(await applications.get(backoffice.id)).toMatchObject({ name: 'Backoffice', homeUrl: 'https://other.test/start' })
  expect(told).toEqual(['application.updated'])
})

test.each([undefined, '', '/', 'javascript:alert(1)', 'http://backoffice.test/'])('refuses %p as the home of an application', async homeUrl => {
  const backoffice = await applications.create({ name: 'Backoffice', homeUrl: HOME })

  expect((await call('POST', '/applications', { name: 'Panel', homeUrl }))?.status).toBe(400)
  // Without one, an update leaves the home it has.
  expect((await call('PATCH', `/applications/${backoffice.id}`, { homeUrl }))?.status).toBe(homeUrl === undefined ? 200 : 400)
  expect(await applications.get(backoffice.id)).toMatchObject({ homeUrl: HOME })
})

test('the home of auth\'s own application is its console, and stays so', async () => {
  const [auth] = await applications.find({ slug: 'auth' })

  const moved = await call('PATCH', `/applications/${auth!.id}`, { homeUrl: HOME })

  expect(moved?.status).toBe(409)
  expect(await applications.get(auth!.id)).toMatchObject({ homeUrl: '/' })
})
