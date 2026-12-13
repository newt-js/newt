import { beforeAll }                  from 'bun:test'
import { describe }                   from 'bun:test'
import { expect }                     from 'bun:test'
import { test }                       from 'bun:test'
import { mkdtemp }                    from 'node:fs/promises'
import { rm }                         from 'node:fs/promises'
import { utimes }                     from 'node:fs/promises'
import { tmpdir }                     from 'node:os'
import { join }                       from 'node:path'
// --------------------------------------------------------
import { CONTENT_SECURITY_POLICY }    from './frontend'
import type { ContentSecurityPolicy } from './frontend'
import { serveFrontend }              from './frontend'

let folder: string

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'newt-frontend-'))
  await Bun.write(join(folder, 'index.html'), '<div id="root"></div>')
  await Bun.write(join(folder, 'assets/app.js'), 'console.log(1)')
  await Bun.write(join(folder, 'consent.html'), 'consent')
  await Bun.write(join(folder, 'assets/a b.js'), 'spaced')
  await Bun.write(join(folder, '.env'), 'SECRET=1')
  await Bun.write(join(folder, '.git/config'), 'x')
})

const get = (path: string) => serveFrontend(folder)(new Request(`http://app.test${path}`))

const hashOf = (script: string) => `'sha256-${new Bun.CryptoHasher('sha256').update(script).digest('base64')}'`

/** The directives of the CSP of a page of this HTML, served under this policy. */
async function policyOf(csp: ContentSecurityPolicy | false | undefined, html: string): Promise<Record<string, string[]>> {
  const own = await mkdtemp(join(tmpdir(), 'newt-frontend-policy-'))
  try {
    await Bun.write(join(own, 'index.html'), html)
    const policy = (await serveFrontend(own, csp)(new Request('http://app.test/'))).headers.get('content-security-policy')!
    return Object.fromEntries(policy.split('; ').map(directive => [directive.split(' ')[0]!, directive.split(' ').slice(1)]))
  } finally {
    await rm(own, { recursive: true })
  }
}

describe('serveFrontend', () => {
  test('hands out a file that exists, and the frontend for any other address, whose router decides', async () => {
    expect(await (await get('/assets/app.js')).text()).toBe('console.log(1)')
    expect(await (await get('/some/address/the/router/knows')).text()).toBe('<div id="root"></div>')
    expect(await (await get('/../../etc/passwd')).text()).toBe('<div id="root"></div>')
  })

  test('a file a path names written encoded too; never a dotfile or dot-folder, nor a path that leaves it, has a NUL or does not decode', async () => {
    expect(await (await get('/assets/a%20b.js')).text()).toBe('spaced')
    for (const path of ['/missing.js', '/../x', '/..%2fx', '/a%00b', '/%E0%A4%A', '/.env', '/%2eenv', '/.git/config', '/assets/../.env']) {
      expect(await (await get(path)).text()).toBe('<div id="root"></div>')
    }
  })

  test('every page refuses to be framed, with its CSP; any other file needs not', async () => {
    for (const path of ['/consent', '/index.html', '/consent.html']) {
      const response = await get(path)
      expect(response.headers.get('x-frame-options')).toBe('DENY')
      expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    }
    expect((await get('/assets/app.js')).headers.get('x-frame-options')).toBeNull()
  })

  test('is a 503 while the frontend is not built', async () => {
    expect((await serveFrontend(join(folder, 'missing'))(new Request('http://app.test/'))).status).toBe(503)
  })

  test('a page changed since is read again: its new scripts\' hashes', async () => {
    const own = await mkdtemp(join(tmpdir(), 'newt-frontend-csp-'))
    try {
      const serveIt = serveFrontend(own)
      await Bun.write(join(own, 'index.html'), '<script>one()</script>')
      const before = (await serveIt(new Request('http://app.test/'))).headers.get('content-security-policy')!
      await Bun.sleep(5)
      await Bun.write(join(own, 'index.html'), '<script>two()</script>')
      const after = (await serveIt(new Request('http://app.test/'))).headers.get('content-security-policy')!

      expect(before).toContain(hashOf('one()'))
      expect(after).toContain(hashOf('two()'))
      expect(after).not.toContain(hashOf('one()'))
    } finally {
      await rm(own, { recursive: true })
    }
  })

  test('a page\'s CSP lets its inline scripts run by their hashes, as written between their tags; not one loaded by its src, nor an empty one', async () => {
    const policy = await policyOf(undefined, '<head><script>one()</script><SCRIPT type="module">\n  two()\n</SCRIPT><script data-src="/later.js">three()</script></head>'
      + '<script src="/chunk.js"></script><script type="module"\n  src="/a.js"></script><script>  </script>')

    expect(policy['script-src']).toEqual(["'self'", hashOf('one()'), hashOf('\n  two()\n'), hashOf('three()')])
    expect(policy['default-src']).toEqual(["'self'"])
  })

  test('its CSP is newt\'s unless told: each directive given replaces newt\'s, a new one is added, and null leaves one out', async () => {
    expect(await policyOf(undefined, '')).toEqual(Object.fromEntries(Object.entries(CONTENT_SECURITY_POLICY).map(([name, sources]) => [name, [...sources]])))
    const policy = await policyOf({ 'img-src': ["'self'", 'https://cdn.test'], 'worker-src': ["'self'"], 'font-src': null }, '')
    expect([policy['img-src'], policy['worker-src'], policy['font-src'], policy['frame-ancestors']]).toEqual([["'self'", 'https://cdn.test'], ["'self'"], undefined, ["'none'"]])
  })

  test('a script-src of its own still gets the hashes; one left out takes none; false is no CSP, but that no page is framed', async () => {
    expect((await policyOf({ 'script-src': ['https://cdn.test'] }, '<script>one()</script>'))['script-src']).toEqual(['https://cdn.test', hashOf('one()')])
    expect((await policyOf({ 'script-src': null }, '<script>one()</script>'))['script-src']).toBeUndefined()
    expect(await policyOf(false, '<script>one()</script>')).toEqual({ 'frame-ancestors': ["'none'"] })
  })

  test('gzips text for a browser that takes it, and the page is asked again every time', async () => {
    const zipped = await serveFrontend(folder)(new Request('http://app.test/assets/app.js', { headers: { 'accept-encoding': 'gzip, br' } }))
    expect(zipped.headers.get('content-encoding')).toBe('gzip')
    expect(zipped.headers.get('vary')).toBe('accept-encoding')
    expect(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(await zipped.arrayBuffer())))).toBe('console.log(1)')
    expect((await get('/assets/app.js')).headers.get('content-encoding')).toBeNull()
    const refused = await serveFrontend(folder)(new Request('http://app.test/assets/app.js', { headers: { 'accept-encoding': 'gzip;q=0, br' } }))
    expect(refused.headers.get('content-encoding')).toBeNull()
    expect((await get('/')).headers.get('cache-control')).toBe('no-cache')
  })

  test('every file is asked again, and a 304 says it did not change until it does', async () => {
    const serveIt = serveFrontend(folder)
    const at = (path: string, etag?: string) => serveIt(new Request(`http://app.test${path}`, { headers: etag ? { 'if-none-match': etag } : {} }))
    const first = await at('/assets/app.js')
    const etag = first.headers.get('etag')!

    expect(first.headers.get('cache-control')).toBe('no-cache')
    expect((await at('/assets/app.js', etag)).status).toBe(304)
    await Bun.sleep(5)
    await Bun.write(join(folder, 'assets/app.js'), 'console.log(2)')
    const changed = await at('/assets/app.js', etag)
    expect([changed.status, await changed.text()]).toEqual([200, 'console.log(2)'])
    await Bun.write(join(folder, 'assets/app.js'), 'console.log(1)')
  })

  test('under a prefix, a path names the file at what follows it', async () => {
    expect(await (await serveFrontend(folder, undefined, '/backoffice')(new Request('http://app.test/backoffice/assets/app.js'))).text()).toBe('console.log(1)')
  })

  test('without its fallback: a file, a folder\'s index.html by its path with /, a 301 to it without, .well-known, else null; never a 503 or a reload', async () => {
    const files = serveFrontend(folder, undefined, '/docs', { fallback: false })
    const get = (path: string) => files(new Request(`http://app.test${path}`))
    expect(await (await get('/docs/assets/app.js'))!.text()).toBe('console.log(1)')
    expect(await (await get('/docs/'))!.text()).toBe('<div id="root"></div>')
    expect(await (await get('/docs/consent.html'))!.text()).toBe('consent')
    for (const path of ['/docs/nothing', '/docs/assets', '/docs/.env', '/docs/.git/config', '/docs/__newt/live-reload.js']) {
      expect(await get(path)).toBeNull()
    }
    await Bun.write(join(folder, 'guide', 'index.html'), 'the guide')
    await Bun.write(join(folder, '.well-known', 'security.txt'), 'Contact: x')
    expect(await (await get('/docs/guide/'))!.text()).toBe('the guide')
    const moved = (await get('/docs/guide?v=1'))!
    expect([moved.status, moved.headers.get('location')]).toEqual([301, '/docs/guide/?v=1'])
    expect(await (await get('/docs/.well-known/security.txt'))!.text()).toBe('Contact: x')
    expect(await get('/docs/guide/.well-known')).toBeNull()
    // A Location is made of the path's own segments under its base: never another host, never a path that says it otherwise.
    const atRoot = serveFrontend(folder, undefined, '', { fallback: false })
    const raw = (path: string) => atRoot(new Request(`http://app.test${path}`))
    for (const path of ['//evil.com/..%2f', '//evil.com/..%2F..%2Fguide', '///evil.com/..%2f', '/\\evil.com/..%2f', '/%5cevil.com/..%2fguide', '/guide/..%2f..%2fguide', '/guide%2f']) {
      const answer = await raw(path)
      expect([path, answer?.status ?? null, answer?.headers.get('location') ?? null]).toEqual([path, null, null])
    }
    expect((await raw('/guide?next=//evil.com'))!.headers.get('location')).toBe('/guide/?next=//evil.com')
    await Bun.write(join(folder, 'a b', 'index.html'), 'spaced folder')
    expect((await raw('/a%20b'))!.headers.get('location')).toBe('/a%20b/')
    // With its fallback, .well-known is a dotfolder as any other: the page.
    expect(await (await serveFrontend(folder)(new Request('http://app.test/.well-known/security.txt'))).text()).toBe('<div id="root"></div>')
    const empty = await mkdtemp(join(tmpdir(), 'newt-files-'))
    expect(await serveFrontend(empty, undefined, '', { fallback: false })(new Request('http://app.test/'))).toBeNull()
    await rm(empty, { recursive: true })
  })

  test('in development, under a prefix, its script listens at the prefix\'s path', async () => {
    const script = await serveFrontend(folder, undefined, '/auth', { development: true })(new Request('http://app.test/auth/__newt/live-reload.js'))

    expect(await script.text()).toContain('new EventSource("/auth/__newt/live-reload")')
  })

  test('in development, a page that listens is told when the frontend is built again', async () => {
    const own = await mkdtemp(join(tmpdir(), 'newt-live-reload-'))
    try {
      await Bun.write(join(own, 'index.html'), '<head></head>')
      const listening = new AbortController()
      const events = await serveFrontend(own, undefined, '', { development: true })(new Request('http://app.test/__newt/live-reload', { signal: listening.signal }))
      const reader = events.body!.getReader()

      const later = new Date(Date.now() + 60_000)
      await utimes(join(own, 'index.html'), later, later)
      const { value } = await reader.read()
      listening.abort()
      await reader.cancel()

      expect(events.headers.get('content-type')).toBe('text/event-stream')
      expect(value).toBe('data: reload\n\n')
    } finally {
      await rm(own, { recursive: true })
    }
  })

  test('in development its pages load the script that reloads them; otherwise not', async () => {
    await Bun.write(join(folder, 'headed.html'), '<head></head>')
    const developing = serveFrontend(folder, undefined, '', { development: true })

    const page = await (await developing(new Request('http://app.test/headed.html'))).text()
    const script = await developing(new Request('http://app.test/__newt/live-reload.js'))

    expect(page).toBe('<head><script src="/__newt/live-reload.js"></script></head>')
    expect(await (await get('/headed.html')).text()).toBe('<head></head>')
    expect(script.headers.get('content-type')).toContain('javascript')
    expect(await (await get('/__newt/live-reload.js')).text()).toBe('<div id="root"></div>')
  })
})
