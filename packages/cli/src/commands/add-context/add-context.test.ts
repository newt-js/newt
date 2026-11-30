import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { join }           from 'node:path'
// --------------------------------------------------------
import { runCommand }     from '../../run/run-command/run-command'
import { checkGenerated } from '../../testing/check-generated/check-generated'
import { generate }       from '../../testing/generate/generate'
import { ADD_BACKEND }    from '../add-backend/add-backend'
import { INIT }           from '../init/init'
import { ADD_CONTEXT }    from './add-context'

const backendProject = async (...stores: string[]) => join(await generate(INIT, ['shop', ...stores]), 'shop')

const addContext = (args: string[], cwd: string) => runCommand(ADD_CONTEXT, args, { cwd, ask: null })

const read = (path: string) => Bun.file(path).text()

const STORAGE_TEST = `import { localFiles } from '@newt-js/core/files/local'
import { HttpRouter } from '@newt-js/core/http'
import { expect }     from 'bun:test'
import { test }       from 'bun:test'

const TEXT = { contentType: 'text/plain', expiresIn: 60 }

test('sales keeps a file uploaded to its signed address', async () => {
  const router = new HttpRouter({ prefix: '/sales/api' })
  const opened = { router, place: 'configured' as const }
  const storage = (await localFiles().open('sales', opened)).private!
  const sized = { ...TEXT, size: 5 }
  const upload = await storage.uploadUrl('notes/hello.txt', sized)
  const sent = { method: 'PUT', headers: upload.headers, body: 'hello' }
  const put = await router.answer(new Request(upload.url, sent))
  expect(put?.ok).toBe(true)
  const uploadedAt = new URL(upload.url).pathname
  expect(uploadedAt).toStartWith('/sales/api/files/')
  const download = await storage.signedUrl('notes/hello.txt', TEXT)
  const got = await router.answer(new Request(download))
  expect(await got?.text()).toBe('hello')
})

test('at a host, its files are signed at that host', async () => {
  const router = new HttpRouter({ prefix: '/sales/api', host: 'sales.midominio.com' })
  const opened = { router, place: 'configured' as const }
  const storage = (await localFiles().open('sales', opened)).private!
  const download = new URL(await storage.signedUrl('notes/hello.txt', TEXT))
  expect(download.host).toBe('sales.midominio.com')
  expect(download.pathname).toStartWith('/sales/api/files/')
})
`

describe('newt add context', () => {
  test("a context on the backend's stores, opened by the backend, whose lint, types and tests pass", async () => {
    const backend = await backendProject()
    expect((await addContext(['sales'], backend)).code).toBe(0)
    const context = await read(join(backend, 'src/contexts/sales/sales.context.ts'))
    expect(context).toContain("const MIGRATIONS_FOLDER = join(import.meta.dir, 'migrations')\n")
    expect(context).toContain('    const site = salesSite()\n')
    expect(await read(join(backend, 'src/contexts/sales/sales.site.ts'))).toContain("  return siteOf('sales')\n")
    expect(context).toContain("const { database, storage } = await openData('sales', {\n      database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },\n      files: localFiles(),")
    expect(context).toContain('router, site }')
    expect(context).toContain('    router.authenticateWith(authenticate)\n')
    expect(await read(join(backend, 'src/auth.ts'))).toContain('export const authenticate: Authenticator = async () => null')
    expect(await read(join(backend, 'src/contexts/contexts.ts'))).toContain('  const sales = await Sales_Context.open(platform, place)\n  return [sales]')
    expect(await read(join(backend, '.env'))).toEndWith('\nSALES_DATABASE=data/databases/sales/sales.sqlite\nSALES_FILES=data/files/sales\n')
    expect(await Bun.file(join(backend, '.env.test')).exists()).toBe(false)
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('with local files, its context keeps a file uploaded to its signed address and serves it', async () => {
    const backend = await backendProject()
    await addContext(['sales'], backend)
    await Bun.write(join(backend, 'src/contexts/sales/sales-storage.test.ts'), STORAGE_TEST)
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('two contexts, each opened in the order they were added', async () => {
    const backend = await backendProject()
    await addContext(['sales'], backend)
    await addContext(['web-session'], backend)
    const contexts = await read(join(backend, 'src/contexts/contexts.ts'))
    expect(contexts).toContain("import { WebSession_Context } from './web-session/web-session.context'")
    expect(contexts).toContain('  const sales = await Sales_Context.open(platform, place)\n  const webSession = await WebSession_Context.open(platform, place)\n  return [sales, webSession]')
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  for (const db of ['postgres', 'mysql']) {
    test(`on ${db}, its url in .env, whose lint and types pass`, async () => {
      const backend = await backendProject('--db', db)
      const output = await addContext(['sales'], backend)
      expect(output.text).toContain(`create the database of sales in your ${db} server, as SALES_DATABASE_URL in .env says`)
      expect(await read(join(backend, '.env.example'))).toMatch(/SALES_DATABASE_URL=.*\/shop__sales\n/)
      expect(await checkGenerated(backend)).toEqual([])
    }, 30_000)
  }

  test('refuses a context whose database would be longer than servers take', async () => {
    const backend = await backendProject('--db', 'postgres')
    const name = 'a'.repeat(60)
    expect((await addContext([name], backend)).text).toBe(`The database of ${name} would be shop__${name}, 66 characters, and servers take 63 at most: give the context a shorter name`)
  })

  test('on s3, its bucket in .env, whose lint and types pass', async () => {
    const backend = await backendProject('--files', 's3')
    expect((await addContext(['sales'], backend)).text).toContain('set SALES_S3_BUCKET in .env to its bucket')
    expect(await read(join(backend, '.env.example'))).toContain('SALES_S3_BUCKET=shop--sales\n')
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('in memory, no variables, and its lint, types and tests pass', async () => {
    const backend = await backendProject('--db', 'memory', '--files', 'memory')
    await addContext(['sales'], backend)
    expect(await read(join(backend, '.env'))).not.toContain('SALES_')
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('run again, it changes nothing', async () => {
    const backend = await backendProject()
    await addContext(['sales'], backend)
    const again = JSON.parse((await addContext(['sales', '--json'], backend)).text) as { files: { status: string }[] }
    expect(again.files.filter(file => file.status !== 'skipped')).toEqual([])
  })

  test('run again once it has a migration, it does not bring back migrations/.gitkeep', async () => {
    const backend = await backendProject()
    await addContext(['sales'], backend)
    const migrations = join(backend, 'src/contexts/sales/migrations')
    await Bun.write(join(migrations, '00001_order_up.sql'), 'SELECT 1')
    await Bun.file(join(migrations, '.gitkeep')).delete()
    await addContext(['sales'], backend)
    expect(await Bun.file(join(migrations, '.gitkeep')).exists()).toBe(false)
  })

  test("from a monorepo's root, in its only backend; with several, --backend says which", async () => {
    const root = join(await generate(INIT, ['acme', '--monorepo', '--backend', 'apps/api']), 'acme')
    expect((await addContext(['sales'], root)).code).toBe(0)
    expect(await Bun.file(join(root, 'apps/api/src/contexts/sales/sales.context.ts')).exists()).toBe(true)
    await runCommand(ADD_BACKEND, ['apps/web'], { cwd: root, ask: null })
    expect((await addContext(['billing'], root)).text).toStartWith('Which backend?')
    expect((await addContext(['billing', '--backend', 'apps/web'], root)).code).toBe(0)
  })

  test('when src/contexts/contexts.ts is not as newt wrote it, writes nothing and says what it would add', async () => {
    const backend = await backendProject()
    await Bun.write(join(backend, 'src/contexts/contexts.ts'), 'export const openContexts = async () => []\n')
    const output = await addContext(['sales', '--json'], backend)
    expect(output.code).toBe(1)
    expect((JSON.parse(output.text) as { error: string }).error).toBe("newt wrote nothing, since its changes go together and some cannot be made:\n- src/contexts/contexts.ts is not as newt wrote it, so newt did not change it: add import { Sales_Context } from './sales/sales.context'; const sales = await Sales_Context.open(platform, place)\n- src/contexts/contexts.ts has no function openContexts that returns a list, so newt did not change it: add sales to the list it returns")
    expect(await Bun.file(join(backend, 'src/contexts/sales/sales.context.ts')).exists()).toBe(false)
  })

  test('refuses a name that is not one, and a backend without the stores newt writes', async () => {
    const backend = await backendProject()
    expect((await addContext(['Sales'], backend)).text).toStartWith("'Sales' cannot name a context")
    expect((await addContext(['api'], backend)).text).toStartWith("'api' cannot name a context")
    expect((await addContext([], backend)).text).toBe('newt add context takes the name of the context, as in newt add context shop')
    const manifest = join(backend, 'package.json')
    await Bun.write(manifest, JSON.stringify({ ...await Bun.file(manifest).json(), newt: undefined }))
    expect((await addContext(['sales'], backend)).text).toStartWith("The backend's package.json says no database nor any storage of newt's for its contexts")
  })
})
