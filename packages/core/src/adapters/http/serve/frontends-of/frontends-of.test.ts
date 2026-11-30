import { afterAll }    from 'bun:test'
import { beforeAll }   from 'bun:test'
import { describe }    from 'bun:test'
import { expect }      from 'bun:test'
import { test }        from 'bun:test'
import { mkdtemp }     from 'node:fs/promises'
import { rm }          from 'node:fs/promises'
import { tmpdir }      from 'node:os'
import { join }        from 'node:path'
// --------------------------------------------------------
import { frontendsOf } from './frontends-of'

const server = {} as Bun.Server<undefined>
let web: string
let backoffice: string

beforeAll(async () => {
  web = await mkdtemp(join(tmpdir(), 'newt-built-web-'))
  backoffice = await mkdtemp(join(tmpdir(), 'newt-built-backoffice-'))
  await Bun.write(join(web, 'index.html'), '<p>the web</p>')
  await Bun.write(join(backoffice, 'index.html'), '<p>the backoffice</p>')
})

afterAll(async () => {
  for (const each of [web, backoffice]) {
    await rm(each, { recursive: true })
  }
})

const at = (path: string) => new Request(`http://shop.test${path}`)

describe('frontendsOf', () => {
  test('each address goes to the frontend of the longest prefix it is under', async () => {
    const frontend = frontendsOf([{ path: '/', app: web, prefix: '' }, { path: '/backoffice', app: backoffice, prefix: '/backoffice' }], false)

    expect(await (await frontend(at('/backoffice'), server)).text()).toBe('<p>the backoffice</p>')
    expect(await (await frontend(at('/backoffice/orders'), server)).text()).toBe('<p>the backoffice</p>')
    expect(await (await frontend(at('/backofficer'), server)).text()).toBe('<p>the web</p>')
    expect(await (await frontend(at('/'), server)).text()).toBe('<p>the web</p>')
  })

  test('an address under none is a 404', async () => {
    const frontend = frontendsOf([{ path: '/backoffice', app: backoffice, prefix: '/backoffice' }], false)
    expect((await frontend(at('/elsewhere'), server)).status).toBe(404)
  })

  test('a frontend at an address is asked of the server there, path and query', async () => {
    const dev = Bun.serve({ port: 0, fetch: request => new Response(`dev ${new URL(request.url).pathname}${new URL(request.url).search}`) })
    try {
      const frontend = frontendsOf([{ path: '/', app: dev.url.href, prefix: '' }], false)
      const asking = { requestIP: () => null } as unknown as Bun.Server<undefined>
      expect(await (await frontend(at('/boards/1?x=2'), asking)).text()).toBe('dev /boards/1?x=2')
    } finally {
      await dev.stop(true)
    }
  })
})
