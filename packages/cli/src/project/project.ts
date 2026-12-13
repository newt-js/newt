import { readdir }           from 'node:fs/promises'
import { basename }          from 'node:path'
import { dirname }           from 'node:path'
import { join }              from 'node:path'
import { relative }          from 'node:path'
import { resolve }           from 'node:path'
import { default as ts }     from 'typescript'
// --------------------------------------------------------
import { CommandError }      from '../commands/command'
import type { ContextNames } from '../names/names'
import type { ModuleNames }  from '../names/names'
import { contextNames }      from '../names/names'
import { moduleNames }       from '../names/names'
import type { DatabaseKind } from '../templates/stores/stores'
import type { FilesKind }    from '../templates/stores/stores'
import { STORE_DATABASES }   from '../templates/stores/stores'
import { STORE_FILES }       from '../templates/stores/stores'

export type WorkspaceRoot = { folder: string, patterns: string[], shape: 'list' | 'packages' }

/** The nearest folder from `cwd` up whose package.json has workspaces: a monorepo's root; null when a package on the way is not one of its workspaces. */
export async function findWorkspaceRoot(cwd: string): Promise<WorkspaceRoot | null> {
  let passed: string | undefined
  for (let folder = cwd; ; folder = dirname(folder)) {
    const manifest = Bun.file(join(folder, 'package.json'))
    if (await manifest.exists()) {
      const { workspaces } = await manifest.json().catch(() => ({})) as { workspaces?: string[] | { packages?: string[] } }
      const found: WorkspaceRoot | null = Array.isArray(workspaces) ? { folder, patterns: workspaces, shape: 'list' }
        : workspaces?.packages ? { folder, patterns: workspaces.packages, shape: 'packages' } : null
      if (found) return passed === undefined || workspaceTakes(found.patterns, relative(folder, passed)) === 'taken' ? found : null
      passed ??= folder
    }
    if (dirname(folder) === folder) return null
  }
}

/** Whether a monorepo's workspace patterns take a folder, given from the root: one pattern takes it and no `!` pattern leaves it out; never one in node_modules. */
export function workspaceTakes(patterns: string[], inRoot: string): 'taken' | 'left out' | 'not taken' {
  if (inRoot.split('/').includes('node_modules')) return 'not taken'
  const matches = (pattern: string) => new Bun.Glob(pattern.replace(/^\.\//, '').replace(/\/$/, '')).match(inRoot)
  if (patterns.some(pattern => pattern.startsWith('!') && matches(pattern.slice(1)))) return 'left out'
  return patterns.some(pattern => !pattern.startsWith('!') && matches(pattern)) ? 'taken' : 'not taken'
}

/** The folders of a monorepo's workspaces, absolute and sorted: those its patterns take that have a package.json. */
export async function workspaceFolders(root: WorkspaceRoot): Promise<string[]> {
  const folders = new Set<string>()
  for (const pattern of root.patterns.filter(each => !each.startsWith('!'))) {
    for await (const path of new Bun.Glob(`${pattern.replace(/^\.\//, '').replace(/\/$/, '')}/package.json`).scan({ cwd: root.folder })) {
      if (workspaceTakes(root.patterns, dirname(path)) === 'taken') folders.add(join(root.folder, dirname(path)))
    }
  }
  return [...folders].sort()
}

/** A folder is a newt backend when its package.json depends on @newt-js/core and it has newt's src/contexts/contexts.ts: a library that depends on core is not one. */
export async function isBackend(folder: string): Promise<boolean> {
  const manifest = Bun.file(join(folder, 'package.json'))
  if (!await manifest.exists()) return false
  const { dependencies } = await manifest.json().catch(() => ({})) as { dependencies?: Record<string, string> }
  if (dependencies?.['@newt-js/core'] === undefined) return false
  return Bun.file(join(folder, 'src/contexts/contexts.ts')).exists()
}

/** The backend a command works on: `--backend`'s; the one `cwd` is in; or, at a monorepo's root, its only one. */
export async function findBackend(cwd: string, given?: string): Promise<string> {
  if (given !== undefined) {
    const folder = resolve(cwd, given)
    if (!await Bun.file(join(folder, 'package.json')).exists()) {
      throw new CommandError(`${given} has no package.json: --backend takes the folder of a backend`)
    }
    if (!await isBackend(folder)) {
      throw new CommandError(`${given} is not a newt backend: a backend's package.json depends on @newt-js/core, and it has src/contexts/contexts.ts`)
    }
    return folder
  }
  for (let folder = cwd; ; folder = dirname(folder)) {
    if (await isBackend(folder)) return folder
    const manifest = Bun.file(join(folder, 'package.json'))
    if (await manifest.exists() && !await manifest.json().then(() => true, () => false)) {
      throw new CommandError(`${relative(cwd, join(folder, 'package.json')) || 'package.json'} is not JSON: fix it, and run the command again`)
    }
    if (await manifest.exists() || dirname(folder) === folder) break
  }
  const root = await findWorkspaceRoot(cwd)
  if (!root) {
    throw new CommandError('This is not a newt backend: no package.json depending on @newt-js/core here or above. Make one with newt init <name>')
  }
  const backends = []
  for (const folder of await workspaceFolders(root)) {
    if (await isBackend(folder)) backends.push(folder)
  }
  if (backends.length === 1) return backends[0]!
  if (backends.length === 0) {
    throw new CommandError('This monorepo has no newt backend: add one with newt add backend <folder>')
  }
  const options = backends.map(folder => relative(cwd, folder))
  throw new CommandError(`Which backend? This monorepo has ${options.join(', ')}: add --backend ${options[0]}`)
}

/** A context of the backend, read from its folder: its name and its modules'. */
type ContextFolder = { name: string, modules: string[] }

export const CONTEXTS_FOLDER = 'src/contexts'

async function foldersIn(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => [])
  return entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
}

/** A backend's contexts, read from its folders: each one of src/contexts with its <name>.context.ts, and its modules, the folders of its modules/ with their <module>.module.ts. */
export async function backendContexts(backend: string): Promise<ContextFolder[]> {
  const contexts: ContextFolder[] = []
  for (const name of await foldersIn(join(backend, CONTEXTS_FOLDER))) {
    const folder = join(backend, CONTEXTS_FOLDER, name)
    if (await Bun.file(join(folder, `${name}.context.ts`)).exists()) {
      const modules = []
      for (const each of await foldersIn(join(folder, 'modules'))) {
        if (await Bun.file(join(folder, 'modules', each, `${each}.module.ts`)).exists()) modules.push(each)
      }
      contexts.push({ name, modules })
    }
  }
  return contexts
}

/** The name of a backend's package, without its npm scope; its folder's name when its package.json has none. */
export async function backendPackageName(backend: string): Promise<string> {
  const json = await Bun.file(join(backend, 'package.json')).json().catch(() => ({})) as { name?: unknown }
  const name = typeof json.name === 'string' && json.name !== '' ? json.name : basename(backend)
  return name.replace(/^@[^/]+\//, '')
}

export type BackendStores = { database: DatabaseKind | undefined, files: FilesKind | undefined }

const kindIn = <K extends string>(kinds: Record<K, unknown>, given: unknown): K | undefined => typeof given === 'string' && Object.hasOwn(kinds, given) ? given as K : undefined

/** The kinds of database and files newt add context gives a new context: those of the backend's package.json, `newt`, as newt init wrote them. */
export async function backendStores(backend: string): Promise<BackendStores> {
  const manifest = Bun.file(join(backend, 'package.json'))
  const { newt } = await manifest.exists() ? await manifest.json().catch(() => ({})) as { newt?: { database?: unknown, files?: unknown } } : {}
  return { database: kindIn(STORE_DATABASES, newt?.database), files: kindIn(STORE_FILES, newt?.files) }
}

/** The names each module of `code` is imported for, as values: an import of a type alone opens nothing. */
function importedNames(code: string): Set<string> {
  const source = ts.createSourceFile('context.ts', code, ts.ScriptTarget.Latest, true)
  const names = new Set<string>()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue
    const bindings = statement.importClause?.namedBindings
    if (!bindings || !ts.isNamedImports(bindings) || statement.importClause.isTypeOnly) continue
    for (const each of bindings.elements.filter(element => !element.isTypeOnly)) names.add(`${statement.moduleSpecifier.text}#${(each.propertyName ?? each.name).text}`)
  }
  return names
}

/** The kind of database a context opens: the adapter of core its <context>.context.ts imports; undefined when it imports none; refuses two. */
export async function contextDatabase(backend: string, context: string): Promise<DatabaseKind | undefined> {
  const path = join(CONTEXTS_FOLDER, context, `${context}.context.ts`)
  const file = Bun.file(join(backend, path))
  const imported = importedNames(await file.exists() ? await file.text() : '')
  const kinds = (Object.keys(STORE_DATABASES) as DatabaseKind[]).filter(kind => imported.has(`${STORE_DATABASES[kind].from}#${STORE_DATABASES[kind].adapter}`))
  if (kinds.length > 1) {
    throw new CommandError(`${path} imports ${kinds.map(kind => `${STORE_DATABASES[kind].adapter}()`).join(' and ')}, and newt cannot tell which database the context opens: leave it one`)
  }
  return kinds[0]
}

/**
 * A module of the backend: the backend, the module's folder and its context's (from
 * `cwd`), its context's names and its own, and the modules of its context.
 */
export type FoundModule = { backend: string, folder: string, contextFolder: string, context: ContextNames, module: ModuleNames, modules: string[], file: (suffix: string) => string }

/** A module of the backend, from `<context>/<module>`; one that is not there says how to add it. */
export async function findModule(given: string | undefined, cwd: string, backendGiven: string | undefined, usage: string): Promise<FoundModule> {
  const [context, module, ...more] = given?.split('/') ?? []
  if (context === undefined || module === undefined || more.length > 0) {
    throw new CommandError(usage)
  }
  const names = { context: contextNames(context), module: moduleNames(module) }
  const backend = await findBackend(cwd, backendGiven)
  const found = (await backendContexts(backend)).find(each => each.name === context)
  if (!found) {
    throw new CommandError(`The backend has no context ${context}: add it with newt add context ${context}`)
  }
  if (!found.modules.includes(module)) {
    throw new CommandError(`The context ${context} has no module ${module}: add it with newt add module ${context}/${module}`)
  }
  const contextFolder = relative(cwd, join(backend, CONTEXTS_FOLDER, context))
  const folder = join(contextFolder, 'modules', module)
  const plural = await writtenPlural(join(cwd, folder), names.module)
  return {
    backend: relative(cwd, backend),
    folder,
    contextFolder,
    context: names.context,
    module: plural === undefined ? names.module : moduleNames(module, plural),
    modules: found.modules,
    file: suffix => join(folder, `${module}${suffix}`),
  }
}

const kebab = (camel: string) => camel.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

/** The plural a module was added with, as its routes file names its module (`registerPersonRoutes(router: HttpRouter, people: Person_Module)`); undefined when it does not. */
async function writtenPlural(folder: string, { folder: module, type }: ModuleNames): Promise<string | undefined> {
  const file = Bun.file(join(folder, `${module}.routes.ts`))
  if (!await file.exists()) return undefined
  const found = new RegExp(`register${type}Routes\\(\\s*\\w+\\s*:\\s*HttpRouter\\s*,\\s*([a-z]\\w*)\\s*:\\s*${type}_Module`).exec(await file.text())
  return found ? kebab(found[1]!) : undefined
}

const IMPORTED = /from\s+'\.\.\/([a-z0-9-]+)\/([a-z0-9-]+)\.context'/g

/** What each context of a backend is opened with: the other contexts its <ctx>.context.ts imports, as newt's lint reads them. */
export async function contextDepsGraph(backend: string, contexts: string[]): Promise<Map<string, string[]>> {
  const graph = new Map<string, string[]>()
  for (const name of contexts) {
    const file = Bun.file(join(backend, CONTEXTS_FOLDER, name, `${name}.context.ts`))
    const text = await file.exists() ? await file.text() : ''
    const used = [...text.matchAll(IMPORTED)].filter(match => match[1] === match[2] && match[1] !== name).map(match => match[1]!)
    graph.set(name, [...new Set(used)])
  }
  return graph
}

/** The contexts `name` is opened with, and those they are, each one after the ones it is opened with; `name` is not among them. */
export function openedBefore(graph: Map<string, string[]>, name: string): string[] {
  const order: string[] = []
  const visit = (each: string) => {
    for (const used of graph.get(each) ?? []) visit(used)
    if (each !== name && !order.includes(each)) order.push(each)
  }
  visit(name)
  return order
}

const DEP = /:\s*(\w+)_Module\b/g

/** What each module of a context uses, by the X_Module types its <m>.deps.ts names, whatever keys it gives them. */
export async function moduleDepsGraph(modulesFolder: string, modules: string[]): Promise<Map<string, string[]>> {
  const byType = new Map(modules.map(folder => [moduleNames(folder).type, moduleNames(folder).module]))
  const graph = new Map<string, string[]>()
  for (const folder of modules) {
    const file = Bun.file(join(modulesFolder, folder, `${folder}.deps.ts`))
    const text = await file.exists() ? await file.text() : ''
    graph.set(moduleNames(folder).module, [...text.matchAll(DEP)].flatMap(match => byType.get(match[1]!) ?? []))
  }
  return graph
}

const NUMBERED = /^(\d{5})_(.+)_(up|down)\.sql$/

/** The number of a table's migration in a folder: the one it has already, or one after the highest there, five digits. */
export async function nextMigration(folder: string, table: string): Promise<string> {
  const files = await readdir(folder).catch(() => [])
  const migrations = files.map(file => NUMBERED.exec(file)).filter(match => match !== null)
  const existing = migrations.find(match => match[2] === table)?.[1]
  return existing ?? String(Math.max(0, ...migrations.map(match => Number(match[1]))) + 1).padStart(5, '0')
}

/** The names of the members a class of `code` declares: its methods, fields, accessors and its constructor's parameter properties. */
export function classMembers(code: string, className: string): string[] {
  const source = ts.createSourceFile('module.ts', code, ts.ScriptTarget.Latest, true)
  const declared = source.statements.find((each): each is ts.ClassDeclaration => ts.isClassDeclaration(each) && each.name?.text === className)
  return (declared?.members ?? []).flatMap(member => {
    if (ts.isConstructorDeclaration(member)) {
      return member.parameters.flatMap(parameter => ts.isParameterPropertyDeclaration(parameter, member) && ts.isIdentifier(parameter.name) ? [parameter.name.text] : [])
    }
    return member.name && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)) ? [member.name.text] : []
  })
}

/** `input`: the type its first input is written with (`string`), when it takes one. */
type UseCase = { inputs: number, input: string | null, returnsNothing: boolean }

/** A use case of a module's class in `code`, read from its method: how many inputs it takes, the type of the first, and whether it tells nothing; null when the class has no such method. */
export function useCaseOf(code: string, className: string, name: string): UseCase | null {
  const source = ts.createSourceFile('module.ts', code, ts.ScriptTarget.Latest, true)
  const declared = source.statements.find((each): each is ts.ClassDeclaration => ts.isClassDeclaration(each) && each.name?.text === className)
  const method = declared?.members.find((member): member is ts.MethodDeclaration => ts.isMethodDeclaration(member) && ts.isIdentifier(member.name) && member.name.text === name)
  if (!method) return null
  const returned = method.type?.getText(source).replace(/\s+/g, '')
  const input = method.parameters[0]?.type?.getText(source).replace(/\s+/g, '') ?? null
  return { inputs: method.parameters.length, input, returnsNothing: returned === 'Promise<void>' || returned === 'void' }
}

const LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^#\s]*))/

/** The values an env file defines, as Bun reads them: with export, quotes and comments. */
export function envValues(text: string): Map<string, string> {
  const values = new Map<string, string>()
  for (const line of text.split('\n')) {
    const match = LINE.exec(line)
    if (match) values.set(match[1]!, match[2] ?? match[3] ?? match[4] ?? '')
  }
  return values
}
