import { afterAll }      from 'bun:test'
import { beforeAll }     from 'bun:test'
import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
import { mkdtemp }       from 'node:fs/promises'
import { rm }            from 'node:fs/promises'
import { tmpdir }        from 'node:os'
import { join }          from 'node:path'
// --------------------------------------------------------
import { serveFrontend } from './serve-frontend'

let folder: string

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'newt-frontend-'))
  await Bun.write(join(folder, 'index.html'), '<div id="root"></div>')
  await Bun.write(join(folder, 'assets/app.js'), 'console.log(1)')
  await Bun.write(join(folder, 'consent.html'), 'consent')
})

afterAll(() => rm(folder, { recursive: true }))

const get = (path: string) => serveFrontend(folder)(new Request(`http://app.test${path}`))

const hashOf = (script: string) => `'sha256-${new Bun.CryptoHasher('sha256').update(script).digest('base64')}'`

describe('serveFrontend', () => {
  test('hands out a file that exists, and the frontend for any other address, whose router decides', async () => {
    expect(await (await get('/assets/app.js')).text()).toBe('console.log(1)')
    expect(await (await get('/some/address/the/router/knows')).text()).toBe('<div id="root"></div>')
    expect(await (await get('/../../etc/passwd')).text()).toBe('<div id="root"></div>')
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

  test('gzips text for a browser that takes it, and the page is asked again every time', async () => {
    const zipped = await serveFrontend(folder)(new Request('http://app.test/assets/app.js', { headers: { 'accept-encoding': 'gzip, br' } }))
    expect(zipped.headers.get('content-encoding')).toBe('gzip')
    expect(zipped.headers.get('vary')).toBe('accept-encoding')
    expect(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(await zipped.arrayBuffer())))).toBe('console.log(1)')
    expect((await get('/assets/app.js')).headers.get('content-encoding')).toBeNull()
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
