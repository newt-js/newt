import { afterAll }           from 'bun:test'
import { afterEach }          from 'bun:test'
import { beforeAll }          from 'bun:test'
import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { mkdtemp }            from 'node:fs/promises'
import { rm }                 from 'node:fs/promises'
import { tmpdir }             from 'node:os'
import { join }               from 'node:path'
// --------------------------------------------------------
import { MemoryCluster }      from '../../application/cluster/memory-cluster/memory-cluster'
import type { ContextApp }    from '../../application/context/context-base/context-base'
import { ContextBase }        from '../../application/context/context-base/context-base'
import type { ContextFiles }  from '../../application/context/context-base/context-base'
import { HttpRouter }         from '../../application/http/router/http-router'
import type { Site }          from '../../application/http/router/route-options'
import type { CapturedLines } from '../../application/platform/log/log'
import { captureLines }       from '../../application/platform/log/log'
import { Platform }           from '../../application/platform/platform/platform'
import { MemoryDatabase }     from '../database/memory/memory-database/memory-database'
import type { ContextToRun }  from './run'
import { runContexts }        from './run'
import { siteOf }             from './run'

/** A built app: its page, and the script it loads. */
const BUILT = join(import.meta.dir, 'fixtures', 'frontend')

const platform = new Platform({ cluster: new MemoryCluster() })

let captured: CapturedLines[] = []

afterEach(() => {
  for (const each of captured) {
    each.restore()
  }
  captured = []
})

/**
 * A context, at its site if it has one, its router answering its name at `path` when it is given one, its pages
 * `<name>'s page` at `page`, under `pagesAt` or its site's app path, its `app` at its site's app path and its other
 * `apps` and `files`.
 */
function context(name: string, log: string[], { of = platform, site, app, apps = [], files, path, page, pagesAt }: { of?: Platform, site?: Site, app?: string, apps?: ContextApp[], files?: ContextFiles[], path?: string, page?: string, pagesAt?: string } = {}): ContextToRun {
  const base = new ContextBase({ name, platform: of, database: new MemoryDatabase(), site, apps: [...app ? [{ path: '/', app }] : [], ...apps], files })
  if (path) base.router.get(path, () => Response.json(name), { public: true })
  if (page) {
    base.pages = new HttpRouter({ prefix: pagesAt ?? base.site.app })
    base.pages.get(page, () => new Response(`${name}'s page`, { headers: { 'content-type': 'text/html' } }), { public: true })
  }
  return {
    name,
    base,
    start: () => void log.push(`${name} started`),
    stopWorker: async () => {
      await Bun.sleep(5)
      log.push(`${name} worker stopped`)
    },
    close: async () => void log.push(`${name} closed`),
  }
}

describe('runContexts', () => {
  test('gives one of its contexts by its name', async () => {
    const shop = context('shop', [])
    const app = runContexts([context('auth', []), shop], { signals: false })

    expect(app.context('shop')).toBe(shop)
    expect(() => app.context('nope')).toThrow('No context named nope is running')
    await app.stop()
  })

  test('serves every context\'s router on one server, with its health by default, starts them all, and stops them the last one first', async () => {
    const log: string[] = []
    const app = runContexts([
      context('auth', log, { path: '/who' }),
      context('shop', log, { path: '/who' }),
      context('reports', log),
    ], { signals: false, serve: { port: 0 } })

    expect(await (await fetch(new URL('/shop/api/who', app.server!.url))).json()).toBe('shop')
    expect((await fetch(new URL('/health-check', app.server!.url))).status).toBe(200)
    expect(log).toEqual(['auth started', 'shop started', 'reports started'])

    const url = app.server!.url
    await Promise.all([app.stop(), app.stop()])
    expect(log.slice(3, 6).sort()).toEqual(['auth worker stopped', 'reports worker stopped', 'shop worker stopped'])
    expect(log.slice(6)).toEqual(['reports closed', 'shop closed', 'auth closed'])
    await expect(fetch(new URL('/shop/api/who', url))).rejects.toThrow()
  })

  test('with health: false, it answers no health', async () => {
    const app = runContexts([context('auth', [], { path: '/who' })], { signals: false, serve: { port: 0, health: false } })

    expect((await fetch(new URL('/health-check', app.server!.url))).status).toBe(404)
    expect((await fetch(new URL('/auth/health-check', app.server!.url))).status).toBe(404)
    await app.stop()
  })

  test('a step that fails keeps none after it from running: every context closes, and then the stop throws', async () => {
    const log: string[] = []
    const broken = (name: string): ContextToRun => ({
      ...context(name, log),
      stopWorker: async () => {
        throw new Error(`${name}'s worker would not stop`)
      },
      close: async () => {
        throw new Error(`${name} would not close`)
      },
    })
    const theirs = captureLines(platform)
    const unscoped = captureLines()
    captured.push(theirs, unscoped)
    const app = runContexts([context('auth', log), broken('shop'), context('reports', log)], { signals: false })

    const failed = await app.stop().catch((error: unknown) => error)

    expect(log).toEqual(['auth started', 'shop started', 'reports started', 'auth worker stopped', 'reports worker stopped', 'reports closed', 'auth closed'])
    expect((failed as AggregateError).errors.map(String)).toEqual(['Error: shop\'s worker would not stop', 'Error: shop would not close'])
    expect(theirs.said('error')).toEqual([expect.stringContaining('stopping shop\'s worker failed'), expect.stringContaining('closing shop failed')])
    expect(unscoped.lines).toEqual([])
  })

  test('refuses contexts of two platforms before anything starts', () => {
    const log: string[] = []

    expect(() => runContexts([
      context('auth', log, { path: '/who' }),
      context('shop', log, { of: new Platform({ cluster: new MemoryCluster() }) }),
    ], { signals: false })).toThrow('The contexts auth, shop are not of one platform')
    expect(log).toEqual([])
  })

  test('on SIGTERM it stops them, then ends the process', async () => {
    const script = `
      import { runContexts } from '${join(import.meta.dir, 'run')}'
      import { Platform } from '${join(import.meta.dir, '../../application/platform/platform/platform')}'
      import { MemoryCluster } from '${join(import.meta.dir, '../../application/cluster/memory-cluster/memory-cluster')}'
      const base = { platform: new Platform({ cluster: new MemoryCluster() }), site: { app: '', api: '/api' }, apps: [], files: [] }
      const context = name => ({ name, base, start: () => console.log(name, 'started'), stopWorker: async () => {}, close: async () => console.log(name, 'stopped') })
      runContexts([context('auth'), context('shop')])
      process.kill(process.pid, 'SIGTERM')
      setTimeout(() => console.log('still running'), 2000)
    `
    const child = Bun.spawn([process.execPath, '-e', script], { stdout: 'pipe', stderr: 'pipe' })

    expect(await child.exited).toBe(0)
    expect((await new Response(child.stdout).text()).trim().split('\n')).toEqual(['auth started', 'shop started', 'shop stopped', 'auth stopped'])
  })

  test('on SIGTERM it ends the process with 1 when a step of the stop fails, every context closed', async () => {
    const script = `
      import { runContexts } from '${join(import.meta.dir, 'run')}'
      import { Platform } from '${join(import.meta.dir, '../../application/platform/platform/platform')}'
      import { MemoryCluster } from '${join(import.meta.dir, '../../application/cluster/memory-cluster/memory-cluster')}'
      const base = { platform: new Platform({ cluster: new MemoryCluster() }), site: { app: '', api: '/api' }, apps: [], files: [] }
      const context = name => ({ name, base, start: () => {}, stopWorker: async () => {}, close: async () => {
        console.log(name, 'closing')
        if (name === 'shop') throw new Error('shop would not close')
      } })
      runContexts([context('auth'), context('shop')])
      process.kill(process.pid, 'SIGTERM')
      setTimeout(() => console.log('still running'), 2000)
    `
    const child = Bun.spawn([process.execPath, '-e', script], { stdout: 'pipe', stderr: 'pipe' })

    expect(await child.exited).toBe(1)
    expect((await new Response(child.stdout).text()).trim().split('\n')).toEqual(['shop closing', 'auth closing'])
  })
})

describe('runContexts, one server for every context', () => {
  test('serves each context\'s routes side by side on one port, with its health and each context\'s, and stops it', async () => {
    const log: string[] = []
    const app = runContexts([
      context('auth', log, { path: '/session' }),
      context('boards', log, { path: '/boards' }),
      context('quiet', log),
    ], { signals: false, serve: { port: 0, health: true } })
    const at = (path: string) => fetch(new URL(path, app.server!.url))

    expect(await (await at('/auth/api/session')).json()).toBe('auth')
    expect(await (await at('/boards/api/boards')).json()).toBe('boards')
    expect((await at('/health-check')).status).toBe(200)
    expect((await at('/auth/health-check')).status).toBe(200)
    expect((await at('/boards/health-check')).status).toBe(200)
    expect((await at('/quiet/health-check')).status).toBe(200)
    expect((await at('/auth/api/nothing')).status).toBe(404)

    await app.stop()
    expect(await at('/health-check').then(() => 'answered', () => 'closed')).toBe('closed')
    expect(log.slice(3)).toEqual(['auth worker stopped', 'boards worker stopped', 'quiet worker stopped', 'quiet closed', 'boards closed', 'auth closed'])
  })

  test('serves each context\'s app at its base, every page under it, beside its API and its health', async () => {
    const log: string[] = []
    const built = await mkdtemp(join(tmpdir(), 'newt-app-'))
    await Bun.write(join(built, 'index.html'), '<p>the boards app</p>')
    const notes = BUILT
    const app = runContexts([
      context('notes', log, { path: '/folders', app: notes }),
      context('boards', log, { path: '/boards', app: built }),
    ], { signals: false, serve: { port: 0, health: true } })
    const at = (path: string) => fetch(new URL(path, app.server!.url))

    for (const path of ['/notes', '/notes/folders/12']) {
      expect(await (await at(path)).text()).toContain('A frontend for serve\'s test')
    }
    for (const path of ['/boards', '/boards/12']) {
      expect(await (await at(path)).text()).toBe('<p>the boards app</p>')
    }
    expect(await (await at('/notes/api/folders')).json()).toBe('notes')
    expect(await (await at('/boards/api/boards')).json()).toBe('boards')
    expect((await at('/notes/api/nothing')).status).toBe(404)
    expect((await at('/boards/api/nothing')).status).toBe(404)
    expect((await at('/notes/health-check')).status).toBe(200)
    expect((await at('/elsewhere')).status).toBe(404)

    await app.stop()
    await rm(built, { recursive: true })
  })

  test("a context's app is served under its CSP, never in a frame, its files at its base", async () => {
    const log: string[] = []
    const notes = BUILT
    const app = runContexts([
      context('notes', log, { path: '/folders', app: notes }),
    ], { signals: false, serve: { port: 0 } })
    const at = (path: string) => fetch(new URL(path, app.server!.url))

    const page = await at('/notes/folders/12')
    expect(page.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    expect(page.headers.get('x-frame-options')).toBe('DENY')
    expect(await (await at('/notes/main.js')).text()).toContain('ready')

    await app.stop()
  })
  test('a context with a host answers there alone, at the paths of its site, and never at another host', async () => {
    const log: string[] = []
    const notes = BUILT
    const app = runContexts([
      context('notes', log, { path: '/folders', app: notes, site: { host: 'notes.test', app: '', api: '/api' } }),
      context('auth', log, { path: '/session', site: { host: 'auth.test', app: '', api: '/api' } }),
      context('boards', log, { path: '/boards' }),
    ], { signals: false, serve: { port: 0, health: true, trustProxy: 1 } })
    const at = (path: string, host?: string, forwarded?: string) => fetch(new URL(path, app.server!.url), {
      headers: { ...host ? { host } : {}, ...forwarded ? { 'x-forwarded-host': forwarded } : {} },
    })

    expect(await (await at('/api/folders', 'Notes.Test')).json()).toBe('notes')
    expect(await (await at('/api/folders', undefined, 'notes.test')).json()).toBe('notes')
    expect(await (await at('/folders/12', 'notes.test')).text()).toContain('A frontend for serve\'s test')
    expect((await at('/health-check', 'notes.test')).status).toBe(200)
    expect((await at('/notes/health-check', 'notes.test')).status).toBe(200)
    expect(await (await at('/api/session', 'auth.test')).json()).toBe('auth')
    expect((await at('/api/folders', 'auth.test')).status).toBe(404)
    expect((await at('/boards/api/boards', 'auth.test')).status).toBe(404)
    expect((await at('/api/folders')).status).toBe(404)
    expect((await at('/folders/12')).status).toBe(404)
    expect((await at('/auth/health-check')).status).toBe(404)
    expect(await (await at('/boards/api/boards')).json()).toBe('boards')
    expect((await at('/health-check')).status).toBe(200)

    await app.stop()
  })

  test('contexts share an origin at paths of their own: an app at the root answers what no longer path does', async () => {
    const log: string[] = []
    const panel = BUILT
    const app = runContexts([
      context('panel', log, { path: '/who', app: panel, site: { app: '', api: '/api' } }),
      context('auth', log, { path: '/who', site: { app: '/auth', api: '/auth' } }),
    ], { signals: false, serve: { port: 0, health: true } })
    const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' } })

    expect(await (await at('/api/who')).json()).toBe('panel')
    expect(await (await at('/auth/who')).json()).toBe('auth')
    expect((await at('/auth/nothing')).status).toBe(404)
    expect((await at('/api/nothing')).status).toBe(404)
    expect((await at('/health-check')).status).toBe(200)
    expect((await at('/auth/health-check')).status).toBe(200)
    for (const path of ['/', '/workspaces/12', '/panel']) {
      expect(await (await at(path)).text()).toContain('A frontend for serve\'s test')
    }
    expect((await fetch(new URL('/workspaces', app.server!.url), { method: 'POST' })).status).toBe(404)

    await app.stop()
  })

  test('an app at an address is its dev server\'s, asked for every page and file, and leaves the APIs beside it', async () => {
    const log: string[] = []
    const dev = Bun.serve({ port: 0, fetch: request => new URL(request.url).pathname === '/main.js'
      ? new Response('ready', { headers: { 'content-type': 'text/javascript' } })
      : new Response('<html><head></head><body>the dev server</body></html>', { headers: { 'content-type': 'text/html' } }) })
    const app = runContexts([
      context('panel', log, { path: '/who', app: dev.url.href, site: { app: '', api: '/api' } }),
      context('auth', log, { path: '/who', site: { app: '/auth', api: '/auth' } }),
    ], { signals: false, serve: { port: 0 } })
    const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { 'accept': 'text/html', 'accept-encoding': 'gzip' } })

    const page = await (await at('/workspaces/12')).text()
    expect(page).toContain('the dev server')
    expect(page).toContain('<meta name="newt:app" content=""><meta name="newt:api" content="/api">')
    expect(await (await at('/main.js')).text()).toBe('ready')
    expect(await (await at('/api/who')).json()).toBe('panel')
    expect(await (await at('/auth/who')).json()).toBe('auth')

    await app.stop()
    await dev.stop(true)
  })
  test('a built app says in its pages where it and its API are, and its files go gzipped', async () => {
    const log: string[] = []
    const notes = BUILT
    const app = runContexts([
      context('notes', log, { path: '/folders', app: notes, site: { app: '', api: '/api' } }),
    ], { signals: false, serve: { port: 0 } })
    const at = (path: string, accept = 'text/html') => fetch(new URL(path, app.server!.url), { headers: { accept, 'accept-encoding': 'gzip' } })

    const page = await (await at('/folders/12')).text()
    expect(page).toContain('<meta name="newt:app" content=""><meta name="newt:api" content="/api">')
    const asset = await at('/main.js', '*/*')
    expect(asset.headers.get('content-encoding')).toBe('gzip')
    expect(await asset.text()).toContain('ready')

    await app.stop()
  })
  test('a built app at its host answers the paths it was built for', async () => {
    const log: string[] = []
    const built = await mkdtemp(join(tmpdir(), 'newt-app-'))
    await Bun.write(join(built, 'index.html'), '<p>the boards app</p>')
    await Bun.write(join(built, 'assets', 'app.js'), 'console.log("boards")')
    const app = runContexts([
      context('boards', log, { path: '/boards', app: built, site: { host: 'boards.test', app: '', api: '/api' } }),
    ], { signals: false, serve: { port: 0 } })
    const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { host: 'boards.test' } })

    expect(await (await at('/assets/app.js')).text()).toBe('console.log("boards")')
    expect(await (await at('/12')).text()).toBe('<p>the boards app</p>')
    expect(await (await at('/api/boards')).json()).toBe('boards')

    await app.stop()
    await rm(built, { recursive: true })
  })

  test('a context with a host answers its pages there alone, beside its API', async () => {
    const log: string[] = []
    const app = runContexts([
      context('notes', log, { path: '/folders', page: '/folders/:id', site: { host: 'notes.test', app: '', api: '/api' } }),
      context('boards', log, { path: '/boards' }),
    ], { signals: false, serve: { port: 0, health: true } })
    const at = (path: string, host?: string) => fetch(new URL(path, app.server!.url), { headers: host ? { host } : {} })

    expect(await (await at('/folders/12', 'notes.test')).text()).toBe('notes\'s page')
    expect(await (await at('/api/folders', 'notes.test')).json()).toBe('notes')
    expect((await at('/folders/12')).status).toBe(404)
    expect(await (await at('/boards/api/boards')).json()).toBe('boards')

    await app.stop()
  })

  test('serves each context\'s pages at its app\'s path beside its API, one under another at the root: what none answers is a 404', async () => {
    const log: string[] = []
    const app = runContexts([
      context('panel', log, { path: '/who', page: '/hello', site: { app: '', api: '/api' } }),
      context('auth', log, { path: '/who', page: '/hello', site: { app: '/auth', api: '/auth/api' } }),
    ], { signals: false, serve: { port: 0, health: true } })
    const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' } })

    expect(await (await at('/hello')).text()).toBe('panel\'s page')
    expect(await (await at('/auth/hello')).text()).toBe('auth\'s page')
    expect(await (await at('/api/who')).json()).toBe('panel')
    expect(await (await at('/auth/api/who')).json()).toBe('auth')
    for (const path of ['/nothing', '/auth/nothing', '/api/nothing']) {
      const missing = await at(path)
      expect([missing.status, missing.headers.get('content-type')]).toEqual([404, expect.stringContaining('application/json')])
      expect(JSON.stringify(await missing.json())).toMatch(/"(route_)?not_found"/)
    }
    expect((await at('/health-check')).status).toBe(200)

    await app.stop()
  })

  test('a context answers at its site\'s app path with its pages or its app: both stop it before anything starts, served or not', () => {
    const log: string[] = []

    for (const serve of [{ port: 0 }, undefined]) {
      expect(() => runContexts([
        context('notes', log, { path: '/folders', page: '/folders/:id', app: BUILT }),
      ], { signals: false, ...serve ? { serve } : {} })).toThrow('notes has both pages and an app at its site\'s app path: it takes one')
    }
    expect(log).toEqual([])
  })

  test('the longest path owns what is under it: an app under pages, pages under an app, an app under an app', async () => {
    const log: string[] = []
    for (const [outer, inner] of [[{ page: '/hello' }, { app: BUILT }], [{ app: BUILT }, { page: '/hello' }], [{ app: BUILT }, { app: BUILT }]] as const) {
      const app = runContexts([
        context('shop', log, { ...outer, path: '/who', site: { app: '/shop', api: '/shop/api' } }),
        context('admin', log, { ...inner, path: '/who', site: { app: '/shop/admin', api: '/admin/api' } }),
      ], { signals: false, serve: { port: 0 } })
      const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' } })
      const paints = async (path: string, owner: Record<string, unknown>, name: string) =>
        expect(await (await at(path)).text()).toContain('page' in owner ? `${name}'s page` : 'A frontend for serve\'s test')

      await paints('/shop/hello', outer, 'shop')
      await paints('/shop/admin/hello', inner, 'admin')
      if ('app' in inner) {
        await paints('/shop/admin', inner, 'admin')
        await paints('/shop/admin/users/12', inner, 'admin')
        expect(await (await at('/shop/admin/main.js')).text()).toContain('ready')
      }
      expect(await (await at('/shop/api/who')).json()).toBe('shop')
      expect(await (await at('/admin/api/who')).json()).toBe('admin')
      await app.stop()
    }
  })

  test('a route of any router answers before an app at a longer path: pages at the root keep their route under another\'s app', async () => {
    const panel = context('panel', [], { page: '/notes/special', site: { app: '', api: '/api' } })
    const app = runContexts([panel, context('notes', [], { app: BUILT })], { signals: false, serve: { port: 0 } })
    const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' } })

    expect(await (await at('/notes/special')).text()).toBe('panel\'s page')
    expect(await (await at('/notes/folders/12')).text()).toContain('A frontend for serve\'s test')

    await app.stop()
  })

  test('pages at the root answer a JSON 404 for what nothing takes; serve\'s frontend at a longer path takes its own', async () => {
    const docs = await mkdtemp(join(tmpdir(), 'newt-docs-'))
    await Bun.write(join(docs, 'index.html'), '<p>the docs</p>')
    const app = runContexts([
      context('panel', [], { page: '/hello', site: { app: '', api: '/api' } }),
    ], { signals: false, serve: { port: 0, frontend: [{ path: '/', app: BUILT }, { path: '/docs', app: docs }] } })
    const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' } })

    const missing = await at('/nothing')
    expect([missing.status, missing.headers.get('content-type')]).toEqual([404, expect.stringContaining('application/json')])
    expect(await missing.json()).toEqual({ error: { code: 'not_found', message: 'Not found' } })
    expect(await (await at('/docs/intro')).text()).toBe('<p>the docs</p>')
    expect(await (await at('/hello')).text()).toBe('panel\'s page')

    await app.stop()
    await rm(docs, { recursive: true })
  })

  test('one context with pages and another with an app run side by side, each at its own app path', async () => {
    const log: string[] = []
    const app = runContexts([
      context('panel', log, { path: '/who', page: '/hello', site: { app: '', api: '/api' } }),
      context('notes', log, { path: '/folders', app: BUILT }),
    ], { signals: false, serve: { port: 0 } })
    const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' } })

    expect(await (await at('/hello')).text()).toBe('panel\'s page')
    expect(await (await at('/notes/folders/12')).text()).toContain('A frontend for serve\'s test')
    expect(await (await at('/api/who')).json()).toBe('panel')
    expect(await (await at('/notes/api/folders')).json()).toBe('notes')
    expect((await at('/nothing')).status).toBe(404)

    await app.stop()
  })

  describe('a context\'s apps and files, each at its path under its site\'s app path', () => {
    let docs = ''
    beforeAll(async () => {
      docs = await mkdtemp(join(tmpdir(), 'newt-files-'))
      await Bun.write(join(docs, 'index.html'), '<p>the docs</p>')
      await Bun.write(join(docs, 'guide.txt'), 'the guide')
      await Bun.write(join(docs, 'intro', 'index.html'), '<p>the intro</p>')
      await Bun.write(join(docs, '.env'), 'SECRET=1')
      await Bun.write(join(docs, '.well-known', 'security.txt'), 'Contact: x')
      await Bun.write(join(docs, '.hidden', 'a.txt'), 'hidden')
    })
    afterAll(() => rm(docs, { recursive: true }))

    test('an app at /spa beside its pages at /: the SPA for every path under it, told it is at /spa; the pages and the API as they are', async () => {
      for (const host of [undefined, 'panel.test']) {
        const app = runContexts([
          context('panel', [], { path: '/who', page: '/hello', apps: [{ path: '/spa', app: BUILT }], site: { ...host ? { host } : {}, app: '', api: '/api' } }),
        ], { signals: false, serve: { port: 0 } })
        const at = (path: string, init: RequestInit = {}) => fetch(new URL(path, app.server!.url), { ...init, headers: { 'accept': 'text/html', ...host ? { host } : {} } })

        const bare = await at('/spa?tab=1', { redirect: 'manual' })
        expect([bare.status, bare.headers.get('location')]).toEqual([301, '/spa/?tab=1'])
        for (const path of ['/spa/', '/spa/contacts/12']) {
          const page = await (await at(path)).text()
          expect(page).toContain('A frontend for serve\'s test')
          expect(page).toContain('<meta name="newt:app" content="/spa"><meta name="newt:api" content="/api">')
        }
        expect(await (await at('/spa/main.js')).text()).toContain('ready')
        expect(await (await at('/hello')).text()).toBe('panel\'s page')
        expect(await (await at('/api/who')).json()).toBe('panel')
        const posted = await at('/spa/contacts', { method: 'POST' })
        expect([posted.status, posted.headers.get('content-type')]).toEqual([404, expect.stringContaining('application/json')])
        const missing = await at('/nothing')
        expect([missing.status, missing.headers.get('content-type')]).toEqual([404, expect.stringContaining('application/json')])
        expect(await (await at('/spar')).text()).not.toContain('A frontend for serve\'s test')
        await app.stop()
      }
    })

    test('under a site\'s app path, an app is told its full path', async () => {
      const app = runContexts([
        context('shop', [], { apps: [{ path: '/', app: BUILT }, { path: '/admin/', app: BUILT }], site: { app: '/shop', api: '/shop/api' } }),
      ], { signals: false, serve: { port: 0 } })
      const at = async (path: string) => (await fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' } })).text()

      expect(await at('/shop/admin/users')).toContain('<meta name="newt:app" content="/shop/admin"><meta name="newt:api" content="/shop/api">')
      expect(await at('/shop/orders')).toContain('<meta name="newt:app" content="/shop"><meta name="newt:api" content="/shop/api">')
      await app.stop()
    })

    test('files as they are: a file, a folder\'s index.html by its path with /, a 301 to it without; else a JSON 404, never a dotfile but in .well-known, never to a POST', async () => {
      const app = runContexts([
        context('panel', [], { page: '/hello', files: [{ path: '/docs', folder: docs }], site: { app: '', api: '/api' } }),
      ], { signals: false, serve: { port: 0 } })
      const at = (path: string, init: RequestInit = {}) => fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' }, redirect: 'manual', ...init })

      expect(await (await at('/docs/guide.txt')).text()).toBe('the guide')
      expect(await (await at('/docs/')).text()).toBe('<p>the docs</p>')
      expect(await (await at('/docs/intro/')).text()).toBe('<p>the intro</p>')
      for (const [path, location] of [['/docs', '/docs/'], ['/docs?v=2', '/docs/?v=2'], ['/docs/intro', '/docs/intro/'], ['/docs/intro?a=b', '/docs/intro/?a=b']]) {
        const moved = await at(path!)
        expect([path, moved.status, moved.headers.get('location')]).toEqual([path, 301, location])
      }
      expect(await (await at('/docs/.well-known/security.txt')).text()).toBe('Contact: x')
      const page = await at('/docs/intro/index.html')
      expect(page.headers.get('content-security-policy')).toContain('default-src')
      const head = await at('/docs/guide.txt', { method: 'HEAD' })
      expect([head.status, await head.text(), head.headers.get('etag')]).toEqual([200, '', expect.any(String)])
      expect((await at('/docs/nothing', { method: 'HEAD' })).status).toBe(404)
      for (const path of ['/docs/nothing', '/docs/.env', '/docs/.hidden/a.txt', '/docs/intro/.well-known/x', '/docs/%2e%2e/secret', '/docs/guide.txt/']) {
        const missing = await at(path)
        expect([path, missing.status, missing.headers.get('content-type')]).toEqual([path, 404, expect.stringContaining('application/json')])
      }
      expect((await at('/docs/guide.txt', { method: 'POST' })).status).toBe(404)
      expect(await (await at('/hello')).text()).toBe('panel\'s page')
      await app.stop()
    })

    test('the longest path owns what is under it: files under an app, files under the API, an app under pages', async () => {
      const app = runContexts([
        context('panel', [], { path: '/who', apps: [{ path: '/', app: BUILT }], files: [{ path: '/static', folder: docs }, { path: '/api/docs', folder: docs }], site: { app: '', api: '/api' } }),
        context('notes', [], { page: '/hello', apps: [{ path: '/spa', app: BUILT }], site: { app: '/notes', api: '/notes/api' } }),
      ], { signals: false, serve: { port: 0 } })
      const at = (path: string) => fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' } })

      expect(await (await at('/static/guide.txt')).text()).toBe('the guide')
      expect((await at('/static/nothing')).status).toBe(404)
      expect(await (await at('/api/docs/guide.txt')).text()).toBe('the guide')
      expect(await (await at('/api/who')).json()).toBe('panel')
      expect((await at('/api/nothing')).status).toBe(404)
      expect(await (await at('/anything')).text()).toContain('A frontend for serve\'s test')
      expect(await (await at('/notes/hello')).text()).toBe('notes\'s page')
      expect(await (await at('/notes/spa/x')).text()).toContain('<meta name="newt:app" content="/notes/spa">')
      await app.stop()
    })

    test('an app at a dev server\'s address, at its path: asked for the whole path, told where it is', async () => {
      const dev = Bun.serve({ port: 0, fetch: request => new Response(`<html><head></head><body>${new URL(request.url).pathname}</body></html>`, { headers: { 'content-type': 'text/html' } }) })
      const app = runContexts([
        context('panel', [], { page: '/hello', apps: [{ path: '/spa', app: dev.url.href }], site: { app: '', api: '/api' } }),
      ], { signals: false, serve: { port: 0 } })

      const page = await (await fetch(new URL('/spa/contacts', app.server!.url), { headers: { accept: 'text/html' } })).text()
      expect(page).toContain('<body>/spa/contacts</body>')
      expect(page).toContain('<meta name="newt:app" content="/spa">')
      await app.stop()
      await dev.stop(true)
    })

    test('two at one path of one host stop it before anything starts, and so does a path that does not start with /', async () => {
      const refused = (contexts: ContextToRun[]) => () => runContexts(contexts, { signals: false, serve: { port: 0 } })
      const site = { app: '', api: '/api' }
      expect(refused([context('panel', [], { page: '/', files: [{ path: '/', folder: docs }], site })])).toThrow('panel has both pages and files at its site\'s app path: it takes one')
      expect(refused([context('panel', [], { app: BUILT, apps: [{ path: '/', app: BUILT }], site })])).toThrow('panel\'s app at / and its app at / both answer at /')
      expect(refused([context('panel', [], { apps: [{ path: '/spa', app: BUILT }], files: [{ path: '/spa/', folder: docs }], site })])).toThrow('panel\'s app at /spa and its files at /spa/ both answer at /spa')
      expect(refused([context('panel', [], { apps: [{ path: '/api', app: BUILT }], site })])).toThrow('panel\'s app at /api and its API both answer at /api')
      expect(refused([context('panel', [], { files: [{ path: '/notes', folder: docs }], site }), context('notes', [], { page: '/' })])).toThrow('panel and notes both answer at /notes')
      for (const path of ['spa', '', '//', '/a//b', '/..', '/a/./b', '/.', '/ayuda/canción', '/ayuda/canci%C3%B3n', '/a b', '/a?b', '/a#b', '/*', '/:id', '/a\\b', '/a%2fb']) {
        expect(refused([context('panel', [], { apps: [{ path, app: BUILT }], site })])).toThrow(`panel's app path is ${path}: write / or its segments, each of letters, digits and - _ ~ . @ + ( ) ! $ & ' , ; =, never . or .., as /spa or /help/guides`)
      }
      expect(refused([context('panel', [], { files: [{ path: '/a b', folder: docs }], site })])).toThrow('panel\'s files path is /a b: write /')
      // So does a site's own path that is not one newt serves at.
      expect(refused([context('panel', [], { site: { app: '/a b', api: '/api' } })])).toThrow(`panel's site's app path is /a b: write / or its segments, each of letters, digits and - _ ~ . @ + ( ) ! $ & ' , ; =, never . or .., as /spa or /help/guides`)
      expect(refused([context('panel', [], { site: { app: '', api: '/api/:v' } })])).toThrow(`panel's site's API path is /api/:v: write / or its segments, each of letters, digits and - _ ~ . @ + ( ) ! $ & ' , ; =, never . or .., as /spa or /help/guides`)
      // At hosts of their own, the same path is fine; a path with a / at its end is the path; and what needs no encoding is written as it is.
      await runContexts([
        context('panel', [], { files: [{ path: '/docs', folder: docs }], site: { host: 'a.test', ...site } }),
        context('shop', [], { files: [{ path: '/docs', folder: docs }, { path: '/a/', folder: docs }, { path: "/@team/a+b/(x)!/$&',;=/v1.2~_-", folder: docs }], site: { host: 'b.test', app: '', api: '/shop/api' } }),
      ], { signals: false, serve: { port: 0 } }).stop()
    })

    test('files at the root never send a browser to another host: a raw //evil.com/..%2f is a 404, not a 301', async () => {
      const app = runContexts([
        context('panel', [], { files: [{ path: '/', folder: docs }], site: { app: '', api: '/api' } }),
      ], { signals: false, serve: { port: 0 } })
      // fetch collapses //: the request goes over a socket of its own, as it is written.
      const raw = async (path: string) => {
        const { promise, resolve } = Promise.withResolvers<string>()
        let text = ''
        const socket = await Bun.connect({ hostname: 'localhost', port: app.server!.port!, socket: {
          data: (_, chunk) => void (text += chunk.toString()),
          close: () => resolve(text),
          error: () => resolve(text),
        } })
        socket.write(`GET ${path} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n`)
        const answer = await promise
        return { status: Number(answer.split(' ')[1]), location: /\r\nlocation: ([^\r]*)/i.exec(answer)?.[1] ?? null }
      }

      for (const path of ['//evil.com/..%2f', '//evil.com/..%2F', '///evil.com/..%2f', '//evil.com/%2e%2e%2f', '/%5cevil.com/..%2f', '/\\evil.com/..%2f']) {
        expect([path, await raw(path)]).toEqual([path, { status: 404, location: null }])
      }
      expect(await raw('/intro')).toEqual({ status: 301, location: '/intro/' })
      await app.stop()
    })

    test('a host given to a context answers before a subdomain another takes: at admin.x.test admin\'s app, at any other x.test\'s', async () => {
      const app = runContexts([
        context('panel', [], { path: '/who', apps: [{ path: '/', app: BUILT }], site: { host: 'x.test', subdomains: true, app: '', api: '/api' } }),
        context('admin', [], { path: '/who', files: [{ path: '/', folder: docs }], site: { host: 'admin.x.test', app: '', api: '/api' } }),
      ], { signals: false, serve: { port: 0 } })
      const at = (path: string, host: string) => fetch(new URL(path, app.server!.url), { headers: { host, accept: 'text/html' } })

      expect(await (await at('/guide.txt', 'admin.x.test')).text()).toBe('the guide')
      expect(await (await at('/api/who', 'admin.x.test')).json()).toBe('admin')
      expect(await (await at('/guide.txt', 'shop.x.test')).text()).toContain('A frontend for serve\'s test')
      expect(await (await at('/api/who', 'shop.x.test')).json()).toBe('panel')
      expect(await (await at('/guide.txt', 'x.test')).text()).toContain('A frontend for serve\'s test')
      await app.stop()
    })

    test('at every subdomain of a context\'s host, its apps and files answer as at its host', async () => {
      const app = runContexts([
        context('auth', [], { files: [{ path: '/docs', folder: docs }], site: { host: 'x.test', subdomains: true, app: '', api: '/api' } }),
        context('shop', [], { apps: [{ path: '/spa', app: BUILT }], site: { host: 'shop.x.test', app: '', api: '/shop/api' } }),
      ], { signals: false, serve: { port: 0 } })
      const at = (path: string, host: string) => fetch(new URL(path, app.server!.url), { headers: { host, accept: 'text/html' } })

      expect(await (await at('/docs/guide.txt', 'x.test')).text()).toBe('the guide')
      expect(await (await at('/docs/guide.txt', 'shop.x.test')).text()).toBe('the guide')
      expect(await (await at('/docs/guide.txt', 'other.x.test')).text()).toBe('the guide')
      expect(await (await at('/spa/x', 'shop.x.test')).text()).toContain('<meta name="newt:app" content="/spa">')
      expect((await at('/spa/x', 'x.test')).status).toBe(404)
      await app.stop()
    })

    test('a page\'s route answers first: pages at the root with /:slug take an app\'s bare path, never what is under it', async () => {
      const app = runContexts([
        context('panel', [], { page: '/:slug', apps: [{ path: '/spa', app: BUILT }], site: { app: '', api: '/api' } }),
      ], { signals: false, serve: { port: 0 } })
      const at = async (path: string) => (await fetch(new URL(path, app.server!.url), { headers: { accept: 'text/html' }, redirect: 'manual' })).text()

      expect(await at('/spa')).toBe('panel\'s page')
      expect(await at('/spa/')).toContain('A frontend for serve\'s test')
      expect(await at('/spa/contacts')).toContain('A frontend for serve\'s test')
      await app.stop()
    })

    test('under an app or files at no host, any method but a GET or a HEAD is a JSON 404, never serve\'s own frontend', async () => {
      const app = runContexts([
        context('panel', [], { apps: [{ path: '/spa', app: BUILT }], files: [{ path: '/docs', folder: docs }], site: { app: '/panel', api: '/panel/api' } }),
      ], { signals: false, serve: { port: 0, frontend: BUILT } })
      const at = (path: string, method: string) => fetch(new URL(path, app.server!.url), { method, headers: { accept: 'text/html' } })

      for (const [path, method] of [['/panel/spa/x', 'POST'], ['/panel/spa', 'PUT'], ['/panel/docs/guide.txt', 'DELETE'], ['/panel/docs/nothing', 'POST']]) {
        const answer = await at(path!, method!)
        expect([path, method, answer.status, answer.headers.get('content-type')]).toEqual([path, method, 404, expect.stringContaining('application/json')])
      }
      expect(await (await at('/elsewhere', 'GET')).text()).toContain('A frontend for serve\'s test')
      await app.stop()
    })
  })

  test('refuses pages that are not where its site has its app', () => {
    expect(() => runContexts([context('sales', [], { page: '/hello', pagesAt: '' })], { signals: false, serve: { port: 0 } }))
      .toThrow('sales\'s pages are at /: its site has its app at /sales')
  })

  test('a context with subdomains answers at each of them as at its host, and only one level down', async () => {
    const log: string[] = []
    const app = runContexts([
      context('auth', log, { path: '/session', site: { host: 'auth.test', subdomains: true, app: '', api: '/api' } }),
    ], { signals: false, serve: { port: 0 } })
    const at = (path: string, host: string) => fetch(new URL(path, app.server!.url), { headers: { host } })

    expect(await (await at('/api/session', 'auth.test')).json()).toBe('auth')
    expect(await (await at('/api/session', 'Backoffice.Auth.Test:3000')).json()).toBe('auth')
    expect((await at('/api/session', 'a.backoffice.auth.test')).status).toBe(404)
    expect((await at('/api/session', 'otherauth.test')).status).toBe(404)

    await app.stop()
  })

  test('two contexts at one path of one host stop it before anything starts', () => {
    const log: string[] = []

    expect(() => runContexts([
      context('auth', log, { path: '/session', site: { host: 'midominio.com', app: '', api: '/api' } }),
      context('boards', log, { path: '/boards', site: { host: 'midominio.com', app: '/boards', api: '/api' } }),
    ], { signals: false, serve: { port: 0 } })).toThrow('auth and boards both answer at midominio.com/api')
    expect(log).toEqual([])
  })

  test('platformWithoutContexts, with contexts, must be theirs; without either there is nothing to run on', () => {
    expect(() => runContexts([context('shop', [])], { signals: false, platformWithoutContexts: new Platform({ cluster: new MemoryCluster() }) }))
      .toThrow('platformWithoutContexts is not the platform of shop')
    expect(() => runContexts([], { signals: false })).toThrow('No context was given')
  })

  test('contexts share a host, or the root, at paths of their own, one under another, never both at one', async () => {
    expect(() => runContexts([
      context('panel', [], { app: 'dist', site: { host: 'studio.test', app: '', api: '/api' } }),
      context('auth', [], { app: 'dist', site: { host: 'studio.test', app: '/auth', api: '/auth' } }),
    ], { signals: false, serve: { port: 0 } })).toThrow('auth\'s app at / and its API both answer at studio.test/auth')
    expect(() => runContexts([
      context('panel', [], { page: '/', site: { host: 'studio.test', app: '', api: '/api' } }),
      context('auth', [], { page: '/', site: { host: 'studio.test', app: '/auth', api: '/auth' } }),
    ], { signals: false, serve: { port: 0 } })).toThrow('auth\'s pages and its API both answer at studio.test/auth')
    expect(() => runContexts([
      context('panel', [], { site: { app: '', api: '/api' } }),
      context('shop', [], { site: { app: '/shop', api: '/api' } }),
    ], { signals: false, serve: { port: 0 } })).toThrow('panel and shop both answer at /api')

    for (const contexts of [
      [context('panel', [], { app: 'dist', site: { app: '', api: '/api' } }), context('auth', [], { site: { app: '/auth/app', api: '/auth' } })],
      [context('panel', [], { page: '/', site: { app: '', api: '/api' } }), context('auth', [], { page: '/', site: { app: '/auth/app', api: '/auth' } })],
      [context('panel', [], { page: '/', site: { host: 'a.test', app: '', api: '/api' } }), context('shop', [], { page: '/', site: { host: 'b.test', app: '', api: '/api' } }), context('home', [], { page: '/', site: { app: '', api: '/api' } })],
      [context('panel', [], { app: 'dist', site: { host: 'a.test', app: '', api: '/api' } }), context('shop', [], { app: 'dist', site: { host: 'b.test', app: '', api: '/shop/api' } })],
    ]) {
      await runContexts(contexts, { signals: false, serve: { port: 0 } }).stop()
    }
  })

  test('the server\'s stop cuts a stream that never ends once its deadline passes', async () => {
    const shop = context('shop', [])
    shop.base.router.get('/live', () => new Response(new ReadableStream({ start: controller => controller.enqueue(new TextEncoder().encode('live')) })), { public: true })
    const app = runContexts([shop], { signals: false, stopTimeoutMs: 100, serve: { port: 0 } })
    const reader = (await fetch(new URL('/shop/api/live', app.server!.url))).body!.getReader()
    await reader.read()
    const started = performance.now()

    await app.stop()

    expect(performance.now() - started).toBeLessThan(1000)
    await reader.cancel().catch(() => {})
  })

  test('with no context yet, it serves the health on platformWithoutContexts', async () => {
    const app = runContexts([], { signals: false, platformWithoutContexts: platform, serve: { port: 0, health: true } })

    expect((await fetch(new URL('/health-check', app.server!.url))).status).toBe(200)
    await app.stop()
  })
})

const NAMES = ['SALES_HOST', 'SALES_APP', 'SALES_API', 'SALES_ORDERS_APP']

afterEach(() => {
  for (const name of NAMES) {
    delete Bun.env[name]
  }
})

describe('siteOf', () => {
  test('is /<context> and /<context>/api at any host, with nothing given', () => {
    expect(siteOf('sales')).toEqual({ app: '/sales', api: '/sales/api' })
  })

  test('at a host of its own, has its app at the root, and its API at /<context>/api', () => {
    Bun.env.SALES_HOST = 'sales.test'

    expect(siteOf('sales')).toEqual({ host: 'sales.test', app: '', api: '/sales/api' })
  })

  test('takes what .env says, and what is given over it', () => {
    Bun.env.SALES_HOST = 'Sales.Test'
    Bun.env.SALES_APP = '/'
    Bun.env.SALES_API = '/api/'

    expect(siteOf('sales')).toEqual({ host: 'sales.test', app: '', api: '/api' })
    expect(siteOf('sales', { app: '/shop', subdomains: true })).toEqual({ host: 'sales.test', subdomains: true, app: '/shop', api: '/api' })
  })

  test('names a context of two words in .env by its upper case, with _', () => {
    Bun.env.SALES_ORDERS_APP = '/orders'

    expect(siteOf('sales-orders').app).toBe('/orders')
  })

  test('refuses a path that is not one newt serves at, naming its variable', () => {
    Bun.env.SALES_API = 'api'
    expect(() => siteOf('sales')).toThrow('SALES_API is api: write / or its segments, each of letters, digits and - _ ~ . @ + ( ) ! $ & \' , ; =, never . or .., as /spa or /help/guides')
    Bun.env.SALES_API = '/api'
    Bun.env.SALES_APP = '/shop/../admin'
    expect(() => siteOf('sales')).toThrow('SALES_APP is /shop/../admin: write /')
    expect(() => siteOf('sales', { app: '/tienda/ñ' })).toThrow('SALES_APP is /tienda/ñ: write /')
    expect(siteOf('sales', { app: '/shop/' }).app).toBe('/shop')
  })
})
