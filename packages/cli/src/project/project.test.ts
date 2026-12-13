import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { mkdtempSync }        from 'node:fs'
import { mkdir }              from 'node:fs/promises'
import { mkdtemp }            from 'node:fs/promises'
import { realpath }           from 'node:fs/promises'
import { tmpdir }             from 'node:os'
import { basename }           from 'node:path'
import { join }               from 'node:path'
// --------------------------------------------------------
import { ADD_BACKEND }        from '../commands/add-backend/add-backend'
import { INIT }               from '../commands/init/init'
import { runCommand }         from '../run/run'
import { generate }           from '../testing/testing'
import { monorepoProject }    from '../testing/testing'
import { backendContexts }    from './project'
import { backendPackageName } from './project'
import { backendStores }      from './project'
import { classMembers }       from './project'
import { contextDatabase }    from './project'
import { contextDepsGraph }   from './project'
import { envValues }          from './project'
import { findBackend }        from './project'
import { findWorkspaceRoot }  from './project'
import { isBackend }          from './project'
import { moduleDepsGraph }    from './project'
import { nextMigration }      from './project'
import { openedBefore }       from './project'
import { useCaseOf }          from './project'
import { workspaceFolders }   from './project'
import { workspaceTakes }     from './project'

describe('findWorkspaceRoot', () => {
  test('the root with its patterns, from the root or any folder inside', async () => {
    const root = await monorepoProject()
    const expected = { folder: root, patterns: ['packages/*'], shape: 'list' as const }
    expect(await findWorkspaceRoot(root)).toEqual(expected)
    expect(await findWorkspaceRoot(join(root, 'packages/utils'))).toEqual(expected)
  })

  test('workspaces given as an object of packages', async () => {
    const root = await monorepoProject({ packages: ['libs/*'] })
    expect(await findWorkspaceRoot(root)).toEqual({ folder: root, patterns: ['libs/*'], shape: 'packages' })
  })

  test('null where no package.json above has workspaces', async () => {
    const folder = await realpath(await mkdtemp(join(tmpdir(), 'newt-cli-root-')))
    await Bun.write(join(folder, 'package.json'), '{ "name": "alone" }')
    expect(await findWorkspaceRoot(folder)).toBeNull()
  })
})
describe('findBackend', () => {
  test('a folder a pattern takes, and none a ! pattern leaves out', () => {
    expect(workspaceTakes(['apps/*', '!apps/legacy'], 'apps/api')).toBe('taken')
    expect(workspaceTakes(['apps/*', '!apps/legacy'], 'apps/legacy')).toBe('left out')
    expect(workspaceTakes(['./apps/*/'], 'apps/api')).toBe('taken')
    expect(workspaceTakes(['apps/*'], 'services/api')).toBe('not taken')
  })

  test('never a folder in node_modules', () => {
    expect(workspaceTakes(['apps/**'], 'apps/one/node_modules/zod')).toBe('not taken')
  })

  test("the folders its patterns take that have a package.json, sorted", async () => {
    const root = await monorepoProject(['packages/*', 'apps/*'])
    await Bun.write(join(root, 'apps/web/package.json'), '{}')
    await mkdir(join(root, 'apps/empty'), { recursive: true })
    expect(await workspaceFolders({ folder: root, patterns: ['packages/*', 'apps/*'], shape: 'list' })).toEqual([join(root, 'apps/web'), join(root, 'packages/utils')])
  })

  async function folderWith(manifest: unknown, contextsTs = true): Promise<string> {
    const folder = await mkdtemp(join(tmpdir(), 'newt-cli-is-backend-'))
    if (manifest !== undefined) await Bun.write(join(folder, 'package.json'), JSON.stringify(manifest))
    if (contextsTs) await Bun.write(join(folder, 'src/contexts/contexts.ts'), '')
    return folder
  }

  test('a folder whose package.json depends on @newt-js/core, with src/contexts/contexts.ts', async () => {
    expect(await isBackend(await folderWith({ dependencies: { '@newt-js/core': '1.0.0' } }))).toBe(true)
  })

  test('not a library that depends on @newt-js/core', async () => {
    expect(await isBackend(await folderWith({ dependencies: { '@newt-js/core': '1.0.0' } }, false))).toBe(false)
  })

  test('not one without it, without a package.json, or with one that is not JSON', async () => {
    expect(await isBackend(await folderWith({ dependencies: { zod: '4.0.0' } }))).toBe(false)
    expect(await isBackend(await folderWith(undefined))).toBe(false)
    const broken = await folderWith(undefined)
    await Bun.write(join(broken, 'package.json'), '{ nope')
    expect(await isBackend(broken)).toBe(false)
  })

  const backendProject = async () => join(await generate(INIT, ['shop']), 'shop')

  async function monorepoWithBackends(...folders: string[]): Promise<string> {
    const root = await monorepoProject(['apps/*', 'packages/*'])
    for (const folder of folders) await runCommand(ADD_BACKEND, [folder], { cwd: root, ask: null })
    return root
  }

  test('the backend, from its folder or any folder inside it', async () => {
    const backend = await backendProject()
    const context = join(backend, 'src/contexts/sales/modules/order')
    await mkdir(context, { recursive: true })
    expect(await findBackend(backend)).toBe(backend)
    expect(await findBackend(context)).toBe(backend)
  })

  test("at a monorepo's root, its only backend", async () => {
    const root = await monorepoWithBackends('apps/api')
    expect(await findBackend(root)).toBe(join(root, 'apps/api'))
  })

  test("from a workspace that is not a backend, the monorepo's only backend", async () => {
    const root = await monorepoWithBackends('apps/api')
    expect(await findBackend(join(root, 'packages/utils'))).toBe(join(root, 'apps/api'))
  })

  test('with several, asks which, naming them', async () => {
    const root = await monorepoWithBackends('apps/api', 'apps/web')
    await expect(findBackend(root)).rejects.toThrow('Which backend? This monorepo has apps/api, apps/web: add --backend apps/api')
  })

  test('--backend names it, from where the command runs', async () => {
    const root = await monorepoWithBackends('apps/api', 'apps/web')
    expect(await findBackend(root, 'apps/web')).toBe(join(root, 'apps/web'))
    expect(await findBackend(join(root, 'apps/api'), '../web')).toBe(join(root, 'apps/web'))
  })

  test('--backend that is not a backend', async () => {
    const root = await monorepoWithBackends('apps/api')
    await expect(findBackend(root, 'packages/utils')).rejects.toThrow("packages/utils is not a newt backend: a backend's package.json depends on @newt-js/core, and it has src/contexts/contexts.ts")
  })

  test('a monorepo without backends says how to add one', async () => {
    await expect(findBackend(await monorepoProject())).rejects.toThrow('This monorepo has no newt backend: add one with newt add backend <folder>')
  })

  test('outside any backend or monorepo says how to make one', async () => {
    const folder = await realpath(await mkdtemp(join(tmpdir(), 'newt-cli-nowhere-')))
    await expect(findBackend(folder)).rejects.toThrow('This is not a newt backend: no package.json depending on @newt-js/core here or above. Make one with newt init <name>')
  })
})

test('each context with its <name>.context.ts, and the folders of its modules, those with their <name>.module.ts, sorted', async () => {
  const backend = await mkdtemp(join(tmpdir(), 'newt-cli-contexts-'))
  await Bun.write(join(backend, 'src/contexts/sales/sales.context.ts'), '')
  for (const module of ['order', 'line', 'invoice']) {
    await Bun.write(join(backend, 'src/contexts/sales/modules', module, `${module}.module.ts`), '')
  }
  // Folders without their <name>.module.ts are no modules.
  await mkdir(join(backend, 'src/contexts/sales/modules/__tests__'), { recursive: true })
  await Bun.write(join(backend, 'src/contexts/auth/auth.context.ts'), '')
  await mkdir(join(backend, 'src/contexts/shared'), { recursive: true })
  expect(await backendContexts(backend)).toEqual([
    { name: 'auth', modules: [] },
    { name: 'sales', modules: ['invoice', 'line', 'order'] },
  ])
})

test('none in a backend without src/contexts', async () => {
  expect(await backendContexts(await mkdtemp(join(tmpdir(), 'newt-cli-contexts-')))).toEqual([])
})

test('the name of its package, without its scope', async () => {
  const backend = await mkdtemp(join(tmpdir(), 'newt-cli-package-'))
  await Bun.write(join(backend, 'package.json'), '{ "name": "@acme/shop" }')
  expect(await backendPackageName(backend)).toBe('shop')
})

test("its folder's name without a package name", async () => {
  const backend = await mkdtemp(join(tmpdir(), 'newt-cli-package-'))
  expect(await backendPackageName(backend)).toBe(basename(backend))
})

async function backendWith(files: Record<string, string>): Promise<string> {
  const backend = await mkdtemp(join(tmpdir(), 'newt-cli-stores-'))
  for (const [path, content] of Object.entries(files)) await Bun.write(join(backend, path), content)
  return backend
}

test("the kinds a new context gets: its package.json's newt, as newt init wrote it", async () => {
  expect(await backendStores(await backendWith({ 'package.json': JSON.stringify({ newt: { database: 'postgres', files: 's3' } }) }))).toEqual({ database: 'postgres', files: 's3' })
})

test("each undefined without them, or with one that is none of newt's", async () => {
  expect(await backendStores(await backendWith({}))).toEqual({ database: undefined, files: undefined })
  expect(await backendStores(await backendWith({ 'package.json': JSON.stringify({ newt: { database: 'mongo' } }) }))).toEqual({ database: undefined, files: undefined })
  expect(await backendStores(await backendWith({ 'package.json': '{ nope' }))).toEqual({ database: undefined, files: undefined })
})

const CONTEXT = 'src/contexts/sales/sales.context.ts'

test('the database a context opens: the adapter its context file imports, whatever its comments name', async () => {
  const code = "import { postgres } from '@newt-js/core/database/postgres'\n// moved off sqlite() in 2026\n"
  expect(await contextDatabase(await backendWith({ [CONTEXT]: code }), 'sales')).toBe('postgres')
})

test('none without one of newt\'s, or with an import of a type alone; and refuses two', async () => {
  expect(await contextDatabase(await backendWith({}), 'sales')).toBeUndefined()
  expect(await contextDatabase(await backendWith({ [CONTEXT]: "import type { sqlite } from '@newt-js/core/database/sqlite'\n" }), 'sales')).toBeUndefined()
  const both = "import { postgres } from '@newt-js/core/database/postgres'\nimport { sqlite } from '@newt-js/core/database/sqlite'\n"
  await expect(contextDatabase(await backendWith({ [CONTEXT]: both }), 'sales')).rejects.toThrow('src/contexts/sales/sales.context.ts imports sqlite() and postgres()')
})

test('each context, with the contexts its <ctx>.context.ts imports', async () => {
  const backend = mkdtempSync(join(tmpdir(), 'newt-cli-contexts-'))
  await Bun.write(join(backend, 'src/contexts/auth/auth.context.ts'), 'export class Auth_Context {}\n')
  await Bun.write(join(backend, 'src/contexts/panel/panel.context.ts'), "import type { Auth_Context } from '../auth/auth.context'\n")
  await Bun.write(join(backend, 'src/contexts/backoffice/backoffice.context.ts'), "import type { Auth_Context } from '../auth/auth.context'\nimport type { Panel_Context } from '../panel/panel.context'\n")
  const graph = await contextDepsGraph(backend, ['auth', 'backoffice', 'panel'])
  expect(graph).toEqual(new Map([['auth', []], ['backoffice', ['auth', 'panel']], ['panel', ['auth']]]))
})

test('the contexts one is opened with, and theirs, each after the ones it is opened with', () => {
  const graph = new Map([['auth', []], ['panel', ['auth']], ['backoffice', ['panel', 'auth']]])
  expect(openedBefore(graph, 'backoffice')).toEqual(['auth', 'panel'])
  expect(openedBefore(graph, 'auth')).toEqual([])
})

test('what each module of a context uses, by the types its deps name, whatever their keys', async () => {
  const context = mkdtempSync(join(tmpdir(), 'newt-cli-graph-'))
  await Bun.write(join(context, 'order/order.deps.ts'), 'export type Order_Deps = {\n  bee: Invoice_Module;\n}\n')
  await Bun.write(join(context, 'invoice/invoice.deps.ts'), 'export type Invoice_Deps = { order: Order_Module }\n')
  expect(await moduleDepsGraph(context, ['order', 'invoice', 'customer'])).toEqual(new Map([['order', ['invoice']], ['invoice', ['order']], ['customer', []]]))
})

async function folderWith(files: string[]): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'newt-cli-migrations-'))
  for (const file of files) await Bun.write(join(folder, file), '')
  return folder
}

test('00001 in a folder without migrations, or without the folder', async () => {
  expect(await nextMigration(await folderWith(['.gitkeep']), 'order')).toBe('00001')
  expect(await nextMigration(join(await folderWith([]), 'missing'), 'order')).toBe('00001')
})

test('one after the highest', async () => {
  expect(await nextMigration(await folderWith(['00001_order_up.sql', '00001_order_down.sql', '00007_invoice_up.sql']), 'customer')).toBe('00008')
})

test("the table's own when it has one already", async () => {
  expect(await nextMigration(await folderWith(['00001_order_up.sql', '00002_invoice_up.sql']), 'order')).toBe('00001')
})

test('the members a class declares, and none of a class that is not there', () => {
  const code = 'export class A { readonly x = 1\n  async create(): Promise<void> {}\n  get y() { return 1 } }\nclass B { z = 1 }\n'
  expect(classMembers(code, 'A')).toEqual(['x', 'create', 'y'])
  expect(classMembers(code, 'C')).toEqual([])
})

const CODE = `export class Order_Module {
  // async ship(input: { id: string }): Promise<void> removed
  async rename(input: { id: string, name: string }): Promise<Order> { return this.get(input) }
  async purge(): Promise<void> {}
  async get(id: string): Promise<OrderDTO> {}
}
`

test('reads a use case from its method, its inputs and whether it tells nothing', () => {
  expect(useCaseOf(CODE, 'Order_Module', 'rename')).toEqual({ inputs: 1, input: '{id:string,name:string}', returnsNothing: false })
  expect(useCaseOf(CODE, 'Order_Module', 'purge')).toEqual({ inputs: 0, input: null, returnsNothing: true })
  expect(useCaseOf(CODE, 'Order_Module', 'get')).toEqual({ inputs: 1, input: 'string', returnsNothing: false })
})

test('none in a comment, or in another class', () => {
  expect(useCaseOf(CODE, 'Order_Module', 'ship')).toBeNull()
  expect(useCaseOf(CODE, 'Other_Module', 'rename')).toBeNull()
})

test('the values of each line, however it is written', () => {
  const text = 'PORT=3000 # api\nA="x y"\nexport B=\'2\'\n# C=3\n  D = 4\nE=\n'
  expect(Object.fromEntries(envValues(text))).toEqual({ PORT: '3000', A: 'x y', B: '2', D: '4', E: '' })
})
