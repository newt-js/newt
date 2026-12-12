import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { join }           from 'node:path'
// --------------------------------------------------------
import { runCommand }     from '../../run/run-command/run-command'
import { checkGenerated } from '../../testing/check-generated/check-generated'
import { generate }       from '../../testing/generate/generate'
import { moduleProject }  from '../../testing/module-project/module-project'
import { ADD_CONTEXT }    from '../add-context/add-context'
import { ADD_DEPS }       from '../add-deps/add-deps'
import { ADD_MODULE }     from '../add-module/add-module'
import type { Command }   from '../command'
import { INIT }           from '../init/init'
import { ADD_AUTH }       from './add-auth'

const run = (command: Command, args: string[], cwd: string) => runCommand(command, args, { cwd, ask: null })

const read = (backend: string, path: string) => Bun.file(join(backend, path)).text()

const backendProject = async () => join(await generate(INIT, ['shop']), 'shop')

describe('newt add auth', () => {
  test('auth in src/contexts/auth, opened from its package as the other contexts are, whose lint, types and tests pass', async () => {
    const backend = await backendProject()

    expect((await run(ADD_AUTH, [], backend)).code).toBe(0)

    const context = await read(backend, 'src/contexts/auth/auth.context.ts')
    expect(context).toContain("import { Auth_Context as Newt_Auth_Context } from '@newt-js/auth'")
    expect(context).toContain('export type Auth_Context = Newt_Auth_Context')
    expect(context).toContain("    const site = {\n      host: new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname,\n      subdomains: true,\n      app: '',\n      api: '/auth/api',\n    }\n    return Newt_Auth_Context.open(platform, place, site)")
    expect(await read(backend, 'src/contexts/contexts.ts')).toMatch(/import \{ Auth_Context \} +from '\.\/auth\/auth\.context'/)
    expect(await read(backend, 'src/contexts/contexts.ts')).toContain('  const auth = await Auth_Context.open(platform, place)\n  return [auth]')
    const { dependencies } = JSON.parse(await read(backend, 'package.json')) as { dependencies: Record<string, string> }
    expect(dependencies['@newt-js/auth']).toMatch(/^\^\d+\.\d+\.\d+/)
    expect(await read(backend, '.env')).toMatch(/\nAUTH_DATABASE=data\/databases\/auth\/auth.sqlite\nAUTH_FILES=data\/files\/auth\nAUTH_SIGNING_KEYS_SECRET=[\w-]{43}\n/)
    expect(await read(backend, '.env.example')).toContain('\nAUTH_SIGNING_KEYS_SECRET=\nSMTP_URL=\nEMAIL_FROM=\n')
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('a module uses auth whole by add deps: the type of the context, which contexts.ts hands it, and its lint, types and tests pass', async () => {
    const backend = await moduleProject()
    await run(ADD_AUTH, [], backend)

    expect((await run(ADD_DEPS, ['sales/order', 'auth'], backend)).code).toBe(0)

    expect(await read(backend, 'src/contexts/sales/modules/order/order.deps.ts')).toContain("import type { Auth_Context } from '../../../auth/auth.context'")
    expect(await read(backend, 'src/contexts/contexts.ts')).toContain('  const auth = await Auth_Context.open(platform, place)\n  const sales = await Sales_Context.open(platform, place, {\n    auth: auth.context,\n  })')
    expect(await checkGenerated(backend)).toEqual([])
  }, 60_000)

  test('a context at no host is told to take the host of PUBLIC_URL, and one added later takes it on its own', async () => {
    const backend = await moduleProject()

    const added = await run(ADD_AUTH, [], backend)
    await run(ADD_CONTEXT, ['billing'], backend)

    expect(added.text).toContain("sales answers at no host, and auth takes the host of PUBLIC_URL, whose requests are then its contexts' alone: give sales that host in the open of sales.context.ts")
    const context = await read(backend, 'src/contexts/billing/billing.context.ts')
    expect(context).toContain("    const site = {\n      host: new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname,\n      app: '/billing',\n      api: '/billing/api',\n    }")
    await run(ADD_MODULE, ['billing/invoice'], backend)
    expect(await checkGenerated(backend)).toEqual([])
  }, 60_000)

  test('a context of its own named auth is not newt\'s: the next ones answer where they did', async () => {
    const backend = await backendProject()
    await run(ADD_CONTEXT, ['auth'], backend)

    await run(ADD_CONTEXT, ['billing'], backend)

    expect(await read(backend, 'src/contexts/billing/billing.context.ts')).toContain("    const site = siteOf('billing')")
  })

  test('run again, it changes nothing', async () => {
    const backend = await backendProject()
    await run(ADD_AUTH, [], backend)

    const again = JSON.parse((await run(ADD_AUTH, ['--json'], backend)).text) as { files: { status: string }[] }

    expect(again.files.filter(file => file.status !== 'skipped')).toEqual([])
  })

  test('takes no name', async () => {
    const backend = await backendProject()

    const output = await run(ADD_AUTH, ['login'], backend)

    expect(output.code).toBe(1)
    expect(output.text).toStartWith('newt add auth takes no arguments, and was given login.')
  })
})
