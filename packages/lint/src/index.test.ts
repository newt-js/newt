import { afterAll }      from 'bun:test'
import { beforeAll }     from 'bun:test'
import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
import { ESLint }        from 'eslint'
import { mkdir }         from 'node:fs/promises'
import { mkdtemp }       from 'node:fs/promises'
import { rm }            from 'node:fs/promises'
import { writeFile }     from 'node:fs/promises'
import { tmpdir }        from 'node:os'
import { dirname }       from 'node:path'
import { join }          from 'node:path'
import { pathToFileURL } from 'node:url'
// --------------------------------------------------------
import { newt }          from './index'
import { SEPARATOR }     from './rules/imports-and-exports/imports-and-exports'

let root: string
let eslint: ESLint

/** Lints one file of an application made with newt, and says which rules complain. */
async function complaints(path: string, code: string, linter = eslint): Promise<string[]> {
  return (await allComplaints(path, code, linter)).filter(rule => !LAYOUT.includes(rule))
}

const LAYOUT = ['newt/imports-and-exports', '@stylistic/padded-blocks', '@stylistic/max-len']

async function allComplaints(path: string, code: string, linter = eslint): Promise<string[]> {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), code)
  const [result] = await linter.lintFiles([join(root, path)])
  return result?.messages.map(each => each.ruleId ?? each.message) ?? []
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'newt-lint-'))
  await writeFile(join(root, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, module: 'ESNext', moduleResolution: 'bundler', paths: { '@/*': ['./src/*'] } }, include: ['**/*.ts'] }))
  eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: newt({ contexts: { folder: 'src/contexts', uses: { auth: [], ws: ['auth'], cs: ['auth'] } } }) })
  // A module is a folder with its <module>.module.ts: these are the modules the tests write files in.
  for (const module of ['src/contexts/ws/modules/order', 'src/contexts/ws/modules/brand', 'src/contexts/ws/modules/transaction', 'src/contexts/ws/modules/folder', 'src/contexts/ws/modules/note', 'app/contexts/ws/modules/order']) {
    await mkdir(join(root, module), { recursive: true })
    await writeFile(join(root, module, `${module.split('/').at(-1)}.module.ts`), '')
  }
})

afterAll(() => rm(root, { recursive: true, force: true }))

describe('the preset of newt', () => {
  test('keeps contexts a tree', async () => {
    expect(await complaints('src/contexts/ws/ws.context.ts', "import { x } from '../cs/cs.context'\nexport const y = x\n")).toEqual(['newt/context-imports'])
    expect(await complaints('src/contexts/ws/ws.context.ts', "import { x } from '@/contexts/cs/cs.context'\nexport const y = x\n")).toEqual(['newt/context-imports'])
    expect(await complaints('src/contexts/ws/ws.context.ts', "import { x } from '../auth/auth.context'\nexport const y = x\n")).toEqual([])
  })

  test('reaches another context only through its class and the modules it publishes', async () => {
    const order = 'src/contexts/ws/modules/order/order.module.ts'
    await complaints('src/contexts/auth/auth.context.ts', 'export class Auth_Context {\n\n  public readonly user: unknown\n\n}\n')
    await complaints('src/contexts/auth/modules/user/user.contract.ts', 'export type UserDTO = { id: string }\n')
    await complaints('src/contexts/auth/modules/secret/secret.contract.ts', 'export type SecretDTO = { id: string }\n')
    await complaints('src/contexts/auth/modules/user/index.ts', "export type { UserDTO } from './user.contract'\n")
    await complaints('src/contexts/auth/modules/secret/index.ts', "export type { SecretDTO } from './secret.contract'\n")

    expect(await complaints(order, "import type { Auth_Context } from '../../../auth/auth.context'\nexport type A = Auth_Context\n")).toEqual([])
    expect(await complaints(order, "import type { UserDTO } from '../../../auth/modules/user'\nexport type U = UserDTO\n")).toEqual([])
    expect(await complaints(order, "import type { UserDTO } from '../../../auth/modules/user/user.contract'\nexport type U = UserDTO\n")).toEqual(['newt/published-modules'])
    expect(await complaints(order, "import type { SecretDTO } from '../../../auth/modules/secret'\nexport type S = SecretDTO\n")).toEqual(['newt/published-modules'])
  })

  test('refuses contexts that are no tree', () => {
    expect(() => newt({ contexts: { folder: 'src/contexts', uses: { auth: ['shop'], shop: ['auth'] } } })).toThrow('auth → shop → auth')
    expect(() => newt({ contexts: { folder: 'src/contexts', uses: { shop: ['auth'] } } })).toThrow("uses 'auth', which is not in `uses`")
  })

  test("reads an alias of the tsconfig's paths as the file it names", async () => {
    expect(await complaints('src/contexts/ws/modules/order/order.module.ts', "import { x } from '@/contexts/ws/modules/brand/brand.repository'\nexport const y = x\n")).toEqual(['newt/module-imports'])
    expect(await complaints('src/contexts/ws/modules/order/order.deps.ts', "import type { x } from '@/contexts/ws/modules/brand'\nexport type Y = typeof x\n")).toEqual([])
  })

  test("puts the aliases of the tsconfig's paths after the packages, each group under its own line", async () => {
    const file = 'src/shared/aliases.ts'
    const ordered = `import { z }   from 'zod'\n${SEPARATOR}\nimport { env } from '@/env'\n${SEPARATOR}\nimport { a }   from './a'\n\nexport const b = [z, env, a]\n`
    expect(await allComplaints(file, ordered)).toEqual([])
    expect(await allComplaints(file, `import { env } from '@/env'\nimport { z }   from 'zod'\n${SEPARATOR}\nimport { a }   from './a'\n\nexport const b = [z, env, a]\n`)).toEqual(['newt/imports-and-exports'])
    const [result] = await eslint.lintFiles([join(root, file)])
    expect(result?.messages[0]?.fix?.text).toBe(ordered.slice(0, ordered.indexOf('\n\n')))
  })

  test('keeps a module writing through persist, never in a transaction of its own', async () => {
    const file = 'src/contexts/ws/modules/brand/brand.repository.ts'
    const base = 'interface Transactions { run(fn: () => void): Promise<void> }\ntype Base = { transactions: Transactions }\n'
    expect(await complaints(file, `${base}export const go = (base: Base) => base.transactions.run(() => {})\n`)).toEqual(['newt/module-transactions'])
    expect(await complaints(file, `${base}export const go = (base: Base) => base['transactions'].run(() => {})\n`)).toEqual(['newt/module-transactions'])
    expect(await complaints(file, `${base}export const go = (base: Base) => {\n  const { transactions } = base\n  return transactions.run(() => {})\n}\n`)).toEqual(['newt/module-transactions'])
  })

  test("a module's own field named transactions, as the repository of a module transaction, is no transaction", async () => {
    const file = 'src/contexts/ws/modules/transaction/transaction.module.ts'
    const code = 'class Transaction_Repository {\n  persist() {\n    return 1\n  }\n}\nexport class Transaction_Module {\n  private readonly transactions = new Transaction_Repository()\n  save() {\n    this.transactions.persist()\n  }\n}\n'
    expect(await complaints(file, code)).toEqual([])
  })

  test("judges a handler's callback by the types TypeScript gives, not by names", async () => {
    const workers = (calls: string) => [
      'class Order_Module {',
      '  fulfil(id: string) {',
      '    return id',
      '  }',
      '}',
      'type Order_Deps = { orders: { fulfil(id: string): void }, customer: { events: { created: { subscribe: (fn: (c: { id: string }) => unknown, s: object) => unknown } } } }',
      'export function register(orders: Order_Module, deps: Order_Deps, untyped: any) {',
      `  deps.customer.events.created.subscribe(o => ${calls}, { strategy: 'handler', queue: 'order.fulfil_on_customer.created' })`,
      '}',
    ].join('\n')
    const file = 'src/contexts/ws/modules/order/workers/order.fulfil.on.customer.created.ts'
    expect(await complaints(file, workers('orders.fulfil(o.id)'))).toEqual([])
    // Named after the module, but not of its type: not the module.
    expect(await complaints(file, workers('deps.orders.fulfil(o.id)'))).toEqual(['newt/reaction-queue'])
    // Of no type TypeScript knows: not judged.
    expect(await complaints(file, workers('untyped.fulfil(o.id)'))).toEqual([])
  })

  test("keeps a module's contract to what the data is", async () => {
    const schema = 'src/contexts/ws/modules/order/order.contract.ts'
    expect(await complaints(schema, "import { defineFilter } from '@newt-js/core'\nimport { z } from 'zod'\nexport const x = [defineFilter, z]\n")).toEqual([])
    expect(await complaints(schema, "import { HttpRouter } from '@newt-js/core/http'\nexport const x = HttpRouter\n")).toEqual(['newt/contract-imports'])
    expect(await complaints(schema, "import { Order } from './order'\nexport const x = Order\n")).toEqual(['newt/contract-imports'])
    // The rest of a module is not its contract: it may.
    expect(await complaints('src/contexts/ws/modules/order/order.routes.ts', "import { HttpRouter } from '@newt-js/core/http'\nexport const x = HttpRouter\n")).toEqual([])
  })

  test("reaches another module only through its index.ts: its DTOs as types, never its fields", async () => {
    await complaints('src/contexts/ws/modules/folder/folder.fields.ts', "import { z } from 'zod'\nexport const FolderFields = z.object({ id: z.string() })\n")
    await complaints('src/contexts/ws/modules/folder/folder.contract.ts', "import type { DTO } from '@newt-js/core'\nimport type { FolderFields } from './folder.fields'\nexport type FolderDTO = DTO<typeof FolderFields>\n")
    expect(await complaints('src/contexts/ws/modules/folder/index.ts', "export type { FolderDTO } from './folder.contract'\n")).toEqual([])
    expect(await complaints('src/contexts/ws/modules/folder/index.ts', "export { FolderFields } from './folder.fields'\n")).toEqual(['newt/module-index'])
    const fields = 'src/contexts/ws/modules/note/note.fields.ts'
    expect((await complaints(fields, "import { z } from 'zod'\nimport { FolderFields } from '../folder/folder.fields'\nexport const NoteFields = z.object({ folderId: FolderFields.shape.id })\n")).sort()).toEqual(['newt/contract-imports', 'newt/module-imports'])
    expect(await complaints(fields, "import { z } from 'zod'\nimport type { FolderDTO } from '../folder'\nexport const NoteFields = z.object({ folderId: z.string() })\nexport type NoteFolder = FolderDTO\n")).toEqual([])
    expect(await complaints('src/contexts/ws/modules/note/note.module.ts', "import { FolderFields } from '@/contexts/ws/modules/folder/folder.fields'\nexport const x = FolderFields\n")).toEqual(['newt/module-imports'])
  })

  test('keeps every public method of a module a use case, wherever the module is', async () => {
    const module = (body: string) => `import { Module, UseCase } from '@newt-js/core'\nexport class Order_Module extends Module {\n${body}\n}\n`
    expect(await complaints('src/contexts/ws/modules/order/order.module.ts', module('@UseCase() async place() {}\nprivate load() {}'))).toEqual([])
    expect(await complaints('src/contexts/ws/modules/order/order.module.ts', module('async place() {}'))).toEqual(['newt/use-case-public-methods'])
    expect(await complaints('src/shared/outbox/outbox.module.ts', module('async dead() {}'))).toEqual(['newt/use-case-public-methods'])
  })

  test("passes a route's body to a use case as it came", async () => {
    const routes = (call: string) => `type OrderPlaceDTO = { item: string }\ndeclare const orders: { place(input: unknown): Promise<void> }\nexport const route = async (request: Request) => orders.place(${call})\n`
    expect(await complaints('src/contexts/ws/modules/order/order.routes.ts', routes('await request.json()'))).toEqual([])
    expect(await complaints('src/contexts/ws/modules/order/order.routes.ts', routes('await request.json() as OrderPlaceDTO'))).toEqual(['newt/route-body-unchecked'])
  })

  test('keeps every body in braces, on lines of its own, a guard too', async () => {
    const file = 'src/contexts/ws/modules/brand/brand.module.ts'
    expect(await complaints(file, 'export function f(x: number) {\n  if (x) {\n    return 1\n  }\n  return 2\n}\n')).toEqual([])
    expect(await complaints(file, 'export function f(x: number) {\n  if (x) return 1\n  return 2\n}\n')).toEqual(['curly'])
    expect(await complaints(file, 'export function f(x: number) {\n  if (x) { return 1 }\n  return 2\n}\n')).toEqual(['brace-style', 'brace-style'])
  })

  test('keeps imports sorted, a class padded inside and lines to 160, strings too', async () => {
    const file = 'src/contexts/ws/modules/brand/brand.module.ts'
    expect(await allComplaints(file, "import { z } from 'zod'\nimport { a } from './a'\nexport const x = [z, a]\n")).toEqual(['newt/imports-and-exports'])
    expect(await allComplaints(file, 'export class A {\n  b = 1\n}\n')).toEqual(['@stylistic/padded-blocks', '@stylistic/padded-blocks'])
    expect(await allComplaints(file, 'export class A {\n\n  b = 1\n\n}\n')).toEqual([])
    expect(await allComplaints(file, `export const long = [${'1, '.repeat(40)}1]\n`)).toEqual([])
    expect(await allComplaints(file, `export const long = [${'1, '.repeat(50)}1]\n`)).toEqual(['@stylistic/max-len'])
    expect(await allComplaints(file, `export const text = '${'a'.repeat(150)}'\n`)).toEqual(['@stylistic/max-len'])
    expect(await allComplaints(file, `// https://example.com/${'a'.repeat(150)}\nexport const x = 1\n`)).toEqual([])
    expect(await allComplaints(file, `import { a } from './${'a'.repeat(150)}'\nexport const x = a\n`)).toEqual([])
  })

  test('refuses a promise left unawaited, or handed where nobody awaits it', async () => {
    const file = 'src/contexts/ws/modules/brand/brand.module.ts'
    expect(await complaints(file, 'async function save() {}\nexport function create() {\n  save()\n}\n')).toEqual(['@typescript-eslint/no-floating-promises'])
    expect(await complaints(file, 'async function save() {}\ndeclare function every(run: () => void): void\nexport function start() {\n  every(async () => {\n    await save()\n  })\n}\n')).toEqual(['@typescript-eslint/no-misused-promises'])
  })

  test("keeps newt's rules on, whatever a comment says", async () => {
    const file = 'src/contexts/ws/modules/order/order.module.ts'
    const module = (body: string) => `import { Module, UseCase } from '@newt-js/core'\nexport class Order_Module extends Module {\n${body}\n}\n`
    // One line, the rule named and a reason given: let off.
    expect(await complaints(file, module('// eslint-disable-next-line newt/use-case-public-methods -- newt calls it by name\nasync place() {}'))).toEqual([])
    // With no reason, the rule stays off for the line, and no-disable says why it may not.
    expect(await complaints(file, module('// eslint-disable-next-line newt/use-case-public-methods\nasync place() {}'))).toEqual(['newt/no-disable'])
    // A stretch of code, or a rule of the preset's.
    expect(await complaints(file, `/* eslint-disable newt/use-case-public-methods */\n${module('async place() {}')}`)).toEqual(['newt/no-disable'])
    expect(await complaints(file, `/* eslint-disable curly */\nexport const f = (x: number) => {\n  if (x) return 1\n  return 2\n}\n`)).toEqual(['newt/no-disable'])
    expect(await complaints(file, `/* eslint newt/use-case-public-methods: "off" */\n${module('async place() {}')}`)).toEqual(['newt/no-disable'])
    // A comment that turns off every rule, or no-disable itself, turns it off too: its processor says it all the same.
    expect(await complaints(file, `/* eslint-disable */\n${module('async place() {}')}`)).toEqual(['newt/no-disable'])
    expect(await complaints(file, `/* eslint-disable newt/no-disable, newt/use-case-public-methods */\n${module('async place() {}')}`)).toEqual(['newt/no-disable'])
    expect(await complaints(file, module('async place() {} // eslint-disable-line'))).toEqual(['newt/no-disable'])
    // A rule of the app's own is the app's.
    expect(await complaints(file, '// eslint-disable-next-line no-console\nconsole.log(1)\n')).toEqual([expect.stringContaining('Unused eslint-disable directive')])
  })

  test("keeps an app's imports, whatever a comment says or an alias hides", async () => {
    const app = 'src/contexts/ws/app'
    await mkdir(join(root, app), { recursive: true })
    await writeFile(join(root, app, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, module: 'Preserve', moduleResolution: 'bundler', jsx: 'react-jsx', paths: { '@/*': ['../../../*'] } }, include: ['**/*.ts', '**/*.tsx'] }))
    expect(await complaints(`${app}/app.tsx`, "// eslint-disable-next-line newt/app-imports\nimport { requiredEnv } from '../../../env'\nexport const a = requiredEnv\n")).toEqual(['newt/no-disable'])
    expect(await complaints(`${app}/main.tsx`, "import { requiredEnv } from '@/env'\nexport const b = requiredEnv\n")).toEqual(['newt/app-imports'])
    // Its .tsx files keep their imports in shape too.
    expect((await allComplaints(`${app}/list.tsx`, "import { b } from './b'\nimport { a } from 'react'\nexport const c = [a, b]\n")).filter(rule => rule !== 'newt/app-files')).toEqual(['newt/imports-and-exports'])
  })

  test('says what a rule of newt found in a message an agent can follow', async () => {
    const path = join(root, 'src/contexts/ws/modules/order/helpers.ts')
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, 'export const x = 1\n')
    const [result] = await eslint.lintFiles([path])
    expect(result?.messages.map(each => each.message)).toEqual([expect.stringContaining('Move its code to one of them')])
  })

  test('reads where a module is from the project, not from the folders above it', async () => {
    const outer = await mkdtemp(join(tmpdir(), 'newt-lint-'))
    const project = join(outer, 'modules', 'proj', 'modules', 'x')
    await mkdir(join(project, 'shop/modules/order'), { recursive: true })
    await writeFile(join(project, 'tsconfig.json'), JSON.stringify({ include: ['**/*.ts'] }))
    await writeFile(join(project, 'shop/modules/order/order.module.ts'), "import { Order_Repository } from '../product/product.repository'\nexport const x = Order_Repository\n")
    try {
      const linter = new ESLint({ cwd: project, overrideConfigFile: true, overrideConfig: newt() })
      const [result] = await linter.lintFiles([join(project, 'shop/modules/order/order.module.ts')])
      expect(result?.messages.map(each => each.ruleId)).toEqual(['newt/module-imports'])
    } finally {
      await rm(outer, { recursive: true, force: true })
    }
  })

  test('lints only the files it is given, when given some', async () => {
    const linter = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: newt({ files: ['app/**/*.ts'], contexts: { folder: 'app/contexts', uses: { auth: [], ws: ['auth'] } } }) })
    expect(await complaints('app/contexts/ws/modules/order/helpers.ts', 'export const x = 1\n', linter)).toEqual(['newt/module-files'])
    expect(await complaints('app/contexts/auth/auth.context.ts', "import { x } from '../ws/ws.context'\nexport const y = x\n", linter)).toEqual(['newt/context-imports'])
    expect(await complaints('other/modules/order/helpers.ts', 'export const x = 1\n', linter)).toEqual([expect.stringContaining('no matching configuration')])
  })

  test("keeps a context's file from handing out a module's own files", async () => {
    const entry = 'src/contexts/ws/ws.context.ts'
    expect(await complaints(entry, "export * from './modules/brand/brand.repository'\n")).toEqual(['newt/module-imports'])
    expect(await complaints(entry, "export type * from './modules/brand/brand.module'\n")).toEqual(['newt/module-imports'])
    expect(await complaints(entry, "export * from './modules/brand/errors/brand-not-found'\n")).toEqual(['newt/module-imports'])
    expect(await complaints(entry, "export type * from './modules/brand'\n")).toEqual([])
    expect(await complaints(entry, "import { x } from './modules/brand/brand.repository'\nexport const y = x\n")).toEqual([])
  })

  test('keeps contexts a tree from any folder ESLint runs in, with the folder written either way', async () => {
    const outer = await mkdtemp(join(tmpdir(), 'newt-lint-'))
    const preset = JSON.stringify(pathToFileURL(join(import.meta.dirname, 'index.ts')).href)
    // A project with its own eslint.config.ts, linted from `inside` it.
    const lint = async (name: string, folder: string, inside: string) => {
      const project = join(outer, name)
      await mkdir(join(project, 'app/contexts/cs'), { recursive: true })
      await mkdir(join(project, 'app/contexts/ws'), { recursive: true })
      await writeFile(join(project, 'tsconfig.json'), JSON.stringify({ include: ['**/*.ts'] }))
      await writeFile(join(project, 'eslint.config.ts'), `import { newt } from ${preset}\nexport default newt({ root: import.meta.dirname, files: ['app/**/*.ts'], contexts: { folder: ${folder}, uses: { auth: [], ws: ['auth'], cs: ['auth'] } } })\n`)
      await writeFile(join(project, 'app/contexts/cs/cs.context.ts'), 'export const x = 1\n')
      await writeFile(join(project, 'app/contexts/ws/ws.context.ts'), "import { x } from '../cs/cs.context'\nexport const y = x\n")
      const [result] = await new ESLint({ cwd: join(project, inside) }).lintFiles([join(project, 'app/contexts/ws/ws.context.ts')])
      return result?.messages.map(each => each.ruleId ?? each.message)
    }
    try {
      expect(await lint('root', "'app/contexts'", '.')).toEqual(['newt/context-imports'])
      expect(await lint('sub', "'./app/contexts/'", 'app')).toEqual(['newt/context-imports'])
      expect(await lint('absolute', "import.meta.dirname + '/app/contexts/'", 'app')).toEqual(['newt/context-imports'])
    } finally {
      await rm(outer, { recursive: true, force: true })
    }
  })

  test('finds the modules of an application without contexts the same way', async () => {
    expect(await complaints('modules/order/helpers.ts', 'export const x = 1\n')).toEqual(['newt/module-files'])
    expect(await complaints('shop/modules/order/helpers.ts', 'export const x = 1\n')).toEqual(['newt/module-files'])
  })
})
