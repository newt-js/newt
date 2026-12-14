import { readdir }           from 'node:fs/promises'
import { basename }          from 'node:path'
import { dirname }           from 'node:path'
import { join }              from 'node:path'
import { relative }          from 'node:path'
import { resolve }           from 'node:path'
import { default as ts }     from 'typescript'
// --------------------------------------------------------
import { classIn }           from '../changes/code-changes/code-changes'
import { firstIn }           from '../changes/code-changes/code-changes'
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
  const { dependencies } = await Bun.file(join(folder, 'package.json')).json().catch(() => ({})) as { dependencies?: Record<string, string> }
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
  const folders = await workspaceFolders(root)
  const taken = await Promise.all(folders.map(isBackend))
  const backends = folders.filter((_, at) => taken[at])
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
    if (!await Bun.file(join(folder, `${name}.context.ts`)).exists()) continue
    const modules = await foldersIn(join(folder, 'modules'))
    const found = await Promise.all(modules.map(each => Bun.file(join(folder, 'modules', each, `${each}.module.ts`)).exists()))
    contexts.push({ name, modules: modules.filter((_, at) => found[at]) })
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
  const { newt } = await Bun.file(join(backend, 'package.json')).json().catch(() => ({})) as { newt?: { database?: unknown, files?: unknown } }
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
  const imported = importedNames(await Bun.file(join(backend, path)).text().catch(() => ''))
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
  if (context === undefined || module === undefined || more.length > 0) throw new CommandError(usage)
  const names = { context: contextNames(context), module: moduleNames(module) }
  const backend = await findBackend(cwd, backendGiven)
  const found = (await backendContexts(backend)).find(each => each.name === context)
  if (!found) throw new CommandError(`The backend has no context ${context}: add it with newt add context ${context}`)
  if (!found.modules.includes(module)) throw new CommandError(`The context ${context} has no module ${module}: add it with newt add module ${context}/${module}`)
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

/** A folder of pages: a page, or a piece of one, named in kebab-case, `contact-rows`. */
const SEGMENT = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

/**
 * A context's pages: the context's folder and its `pages/` (from `cwd`), the folders given under it, the file that
 * registers its pages, and what its context's file says of them.
 */
export type FoundPages = {
  /** The backend's folder, from `cwd`. */
  backendFolder: string,
  context: string,
  contextFolder: string,
  pages: string,
  /** The folders given under `pages/`: the page first, then the pieces it is made of. */
  segments: string[],
  modules: string[],
  /** Its `<context>.pages.ts`, from `cwd`, which registers each page. */
  pagesFile: string,
  /** Its context's file, from `cwd`. */
  contextFile: string,
  /** Whether its context gives its base its pages already: `pagesAt(…)`, or `base.pages` assigned. */
  wired: boolean,
  /** Whether its context has an `authenticate` its pages can know who asks with. */
  authenticates: boolean,
  /** Its site's app path, '' for the root, when its file writes it as it is; none when newt cannot read it. */
  siteApp: string | undefined,
}

/** An expression as it is, without what only types it: `x as const`, `x satisfies T`, `(x)`, `<T>x`. */
function unwrapped(node: ts.Expression): ts.Expression {
  let each = node
  while (ts.isAsExpression(each) || ts.isSatisfiesExpression(each) || ts.isParenthesizedExpression(each) || ts.isTypeAssertionExpression(each)) each = each.expression
  return each
}

const statementsOf = (node: ts.Node): readonly ts.Statement[] =>
  ts.isBlock(node) || ts.isSourceFile(node) || ts.isModuleBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node) ? node.statements : []

/** Whether a binding names `name`: `name`, or inside `{ name }`, `[name]`, `{ a: name }`. */
const binds = (binding: ts.BindingName, name: string): boolean => ts.isIdentifier(binding)
  ? binding.text === name
  : binding.elements.some(each => !ts.isOmittedExpression(each) && binds(each.name, name))

/**
 * The declaration of the variable `name` where `from` is, by its scope: the nearest block that declares it, and what it
 * starts as; `parameter` for a function's parameter, plain or taken apart; none when nothing here declares it.
 */
function declarationOf(name: string, from: ts.Node): { starts: ts.Expression | undefined } | 'parameter' | undefined {
  for (let node = from.parent; node as ts.Node | undefined; node = node.parent) {
    if (ts.isFunctionLike(node) && node.parameters.some(each => binds(each.name, name))) return 'parameter'
    for (const statement of statementsOf(node)) {
      if (!ts.isVariableStatement(statement)) continue
      const found = statement.declarationList.declarations.find(each => binds(each.name, name))
      if (found) return { starts: ts.isIdentifier(found.name) ? found.initializer : undefined }
    }
    if (ts.isSourceFile(node)) return undefined
  }
  return undefined
}

const isUndefined = (node: ts.Expression | undefined) => node !== undefined && ts.isIdentifier(unwrapped(node)) && (unwrapped(node) as ts.Identifier).text === 'undefined'

/** The object a call is given at `argument`: written in the call, or the one the variable it is given starts as. */
function objectGiven(call: ts.CallExpression, argument: number): ts.ObjectLiteralExpression | undefined {
  const given = call.arguments[argument] && unwrapped(call.arguments[argument])
  const declared = given && ts.isIdentifier(given) ? declarationOf(given.text, call) : undefined
  const object = given && ts.isIdentifier(given) ? (typeof declared === 'object' ? declared.starts : undefined) : given
  const found = object && unwrapped(object)
  return found && ts.isObjectLiteralExpression(found) ? found : undefined
}

/** What a variable or a property's value starts as, unwrapped: written there, or by the variable it names, by its scope; `unread` for what cannot be read so, as a parameter or a variable made elsewhere. */
function valueOf(node: ts.Expression, from: ts.Node): ts.Expression | 'unread' | undefined {
  const given = unwrapped(node)
  if (!ts.isIdentifier(given) || given.text === 'undefined') return given
  const declared = declarationOf(given.text, from)
  if (typeof declared !== 'object') return 'unread'
  return declared.starts && unwrapped(declared.starts)
}

/** Whether a list of a context's apps or files, as it is written, has one at its site's app path, `/`; or may, as newt cannot read it all. */
function atAppPath(list: ts.Expression | 'unread' | undefined, from: ts.Node): boolean {
  if (list === 'unread') return true
  if (list === undefined || isUndefined(list)) return false
  if (!ts.isArrayLiteralExpression(list)) return true
  return list.elements.some(element => {
    const entry = ts.isSpreadElement(element) ? undefined : valueOf(element, from)
    if (entry === undefined || entry === 'unread' || !ts.isObjectLiteralExpression(entry)) return true
    const path = entry.properties.find(property => property.name !== undefined && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) && property.name.text === 'path')
    if (entry.properties.some(ts.isSpreadAssignment) || !path || !(ts.isPropertyAssignment(path) || ts.isShorthandPropertyAssignment(path))) return true
    const value = valueOf(ts.isPropertyAssignment(path) ? path.initializer : path.name, path)
    return value === undefined || value === 'unread' || !ts.isStringLiteralLike(value) || value.text.replace(/\/+$/, '') === ''
  })
}

/** The names a file imports from newt's core, `@newt-js/core` or one of its entry points, as it calls them. */
const coreImports = (source: ts.SourceFile) => new Set(source.statements.flatMap(statement =>
  ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && /^@newt-js\/core(\/|$)/.test(statement.moduleSpecifier.text)
  && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)
    ? statement.importClause.namedBindings.elements.map(each => each.name.text)
    : []))

/**
 * Whether an object gives `files` the call of an adapter of newt's core, as `files: localFiles()`: the adapter of its
 * storage, which is now `storage`. A call of its own, `files: docsFolders()`, is not.
 */
const filesAsStorage = (object: ts.ObjectLiteralExpression | undefined, fromCore: Set<string>) => (object?.properties ?? []).some(property => {
  if (!ts.isPropertyAssignment(property) || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) || property.name.text !== 'files') return false
  const given = unwrapped(property.initializer)
  return ts.isCallExpression(given) && ts.isIdentifier(given.expression) && fromCore.has(given.expression.text)
})

/** What a name starts as, when a `const` declares it where `from` is, by its scope; none for a `let`, a parameter or what it cannot find. */
function constStarts(name: string, from: ts.Node): ts.Expression | undefined {
  for (let node = from.parent; node as ts.Node | undefined; node = node.parent) {
    if (ts.isFunctionLike(node) && node.parameters.some(each => binds(each.name, name))) return undefined
    for (const statement of statementsOf(node)) {
      if (!ts.isVariableStatement(statement)) continue
      const found = statement.declarationList.declarations.find(each => binds(each.name, name))
      if (found) return (statement.declarationList.flags & ts.NodeFlags.Const) !== 0 && ts.isIdentifier(found.name) && found.initializer ? unwrapped(found.initializer) : undefined
    }
    if (ts.isSourceFile(node)) return undefined
  }
  return undefined
}

/** An object written as it is: in place, or as the `const` it names starts; none for anything else, or one with a spread. */
function literalObject(node: ts.Expression | undefined, from: ts.Node): ts.ObjectLiteralExpression | undefined {
  const given = node && unwrapped(node)
  const object = given && ts.isIdentifier(given) ? constStarts(given.text, from) : given
  return object && ts.isObjectLiteralExpression(object) && !object.properties.some(ts.isSpreadAssignment) ? object : undefined
}

/**
 * The app path of the site the one ContextBase.open of a context's file gives, when it is written as it is: an object, in
 * place or by a `const`, whose `app` is a string, `''` or `/` for the root or a path from `/`, as the prefix its pages
 * take, without the `/` at its end. None for anything else: `siteOf`, which .env moves, a `let`, a spread, two opens.
 */
function siteAppOf(opens: ts.CallExpression[]): string | undefined {
  const [open] = opens
  if (opens.length !== 1 || !open) return undefined
  const options = literalObject(open.arguments[0], open)
  const property = options?.properties.find(each => each.name !== undefined && (ts.isIdentifier(each.name) || ts.isStringLiteral(each.name)) && each.name.text === 'site')
  const site = property && (ts.isPropertyAssignment(property) ? literalObject(property.initializer, property) : ts.isShorthandPropertyAssignment(property) ? literalObject(property.name, property) : undefined)
  const app = site?.properties.find(each => each.name !== undefined && (ts.isIdentifier(each.name) || ts.isStringLiteral(each.name)) && each.name.text === 'app')
  const value = app && ts.isPropertyAssignment(app) ? unwrapped(app.initializer) : undefined
  return value && ts.isStringLiteralLike(value) && /^(|\/|(\/[^/]+)+\/?)$/.test(value.text) ? value.text.replace(/\/$/, '') : undefined
}

/** Whether an object gives `apps` or `files` one at its site's app path, or may: `apps: undefined`, `apps: []` or those at paths of their own are none. */
const namesAtAppPath = (object: ts.ObjectLiteralExpression | undefined) => (object?.properties ?? []).some(property => {
  const name = property.name
  if (!name || !(ts.isIdentifier(name) || ts.isStringLiteral(name)) || (name.text !== 'apps' && name.text !== 'files')) return false
  if (ts.isPropertyAssignment(property)) return atAppPath(valueOf(property.initializer, property), property)
  if (ts.isShorthandPropertyAssignment(property)) return atAppPath(valueOf(property.name, property), property)
  return true
})

/** Whether the class around a node extends one imported from `from`: newt's auth's context, whose open takes an app. */
function extendsFrom(node: ts.Node, source: ts.SourceFile, from: string): boolean {
  let around: ts.Node | undefined = node
  while (around && !ts.isClassLike(around)) around = around.parent
  const extended = around && ts.isClassLike(around) ? around.heritageClauses?.find(each => each.token === ts.SyntaxKind.ExtendsKeyword)?.types[0]?.expression : undefined
  if (!extended || !ts.isIdentifier(extended)) return false
  return source.statements.some(statement => ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text === from
    && statement.importClause?.namedBindings !== undefined && ts.isNamedImports(statement.importClause.namedBindings)
    && statement.importClause.namedBindings.elements.some(each => each.name.text === extended.text))
}

const ASSIGNMENTS = new Set([ts.SyntaxKind.EqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken])

/** `base.pages`, or `<x>.base.pages`: a context's base's pages. */
const isBasePages = (node: ts.Expression) => ts.isPropertyAccessExpression(node) && node.name.text === 'pages'
  && ((ts.isIdentifier(node.expression) && node.expression.text === 'base') || (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'base'))

/**
 * What a context's file says of its screens. `atAppPath`, when it serves an app or files at its site's app path, or may:
 * `ContextBase.open({ …, apps: [{ path: '/', … }] })`, or `files`, the object written in the call or the one the variable
 * it is given starts as, by its scope, and a list or an entry it cannot read, or a path not written as a string, counted
 * as one there; or, in a class that extends newt's auth's context, `super.open(platform, place, site, app)`, whose app
 * is at that path. `apps: undefined`, an empty list and those at paths of their own are none. What it cannot see by
 * reading, a spread of the options, an alias of ContextBase, a computed key or an object made elsewhere, it leaves to
 * runContexts, which refuses both as it starts. A path is read as it is written or by the constant it names.
 * `filesAsStorage`, when it gives `files` the call of an adapter it imports from newt's core, its storage as it was
 * named before. `siteApp`, its site's app path, when it is written as it is. `pages`, when it gives its base its pages: a call to `pagesAt(…)`, or `base.pages`/`<x>.base.pages`
 * assigned. `authenticate`, when it imports or declares one.
 */
export function contextScreens(code: string): { atAppPath: boolean, filesAsStorage: boolean, pages: boolean, authenticate: boolean, siteApp: string | undefined } {
  const source = ts.createSourceFile('context.ts', code, ts.ScriptTarget.Latest, true)
  const opens = (node: ts.Node): node is ts.CallExpression => ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
    && node.expression.name.text === 'open' && ts.isIdentifier(node.expression.expression) && node.expression.expression.text === 'ContextBase'
  const fromCore = coreImports(source)
  const storageGiven = firstIn(source, node => opens(node) && filesAsStorage(objectGiven(node, 0), fromCore) ? true : undefined) ?? false
  const calls: ts.CallExpression[] = []
  firstIn(source, node => void (opens(node) && calls.push(node)))
  const siteApp = siteAppOf(calls)
  const atAppPath = firstIn(source, node => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'open') return undefined
    const { expression } = node.expression
    if (expression.kind === ts.SyntaxKind.SuperKeyword) {
      return node.arguments.length >= 4 && !isUndefined(node.arguments[3]) && extendsFrom(node, source, '@newt-js/auth') ? true : undefined
    }
    return ts.isIdentifier(expression) && expression.text === 'ContextBase' && namesAtAppPath(objectGiven(node, 0)) ? true : undefined
  }) ?? false
  const pages = firstIn(source, node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'pagesAt') return true
    return ts.isBinaryExpression(node) && ASSIGNMENTS.has(node.operatorToken.kind) && isBasePages(node.left) ? true : undefined
  }) ?? false
  const authenticate = firstIn(source, node => (ts.isImportSpecifier(node) || ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node))
    && node.name !== undefined && ts.isIdentifier(node.name) && node.name.text === 'authenticate' ? true : undefined) ?? false
  return { atAppPath, filesAsStorage: storageGiven, pages, authenticate, siteApp }
}

/** A context's pages, and the folders given under them, from `<context>/<page>/<piece>…`: `ws/contacts/contact-rows`. */
export async function findPages(given: string | undefined, cwd: string, backendGiven: string | undefined, usage: string): Promise<FoundPages> {
  const [context, ...segments] = given?.split('/').filter(each => each !== '') ?? []
  if (context === undefined) throw new CommandError(usage)
  const wrong = segments.find(each => !SEGMENT.test(each))
  if (wrong !== undefined) {
    throw new CommandError(`'${wrong}' cannot be a folder of pages: lowercase words joined by -, as in contact-rows`)
  }
  const backend = await findBackend(cwd, backendGiven)
  const found = (await backendContexts(backend)).find(each => each.name === context)
  if (!found) throw new CommandError(`The backend has no context ${context}: add it with newt add context ${context}`)
  const contextFolder = relative(cwd, join(backend, CONTEXTS_FOLDER, context))
  const contextFile = join(contextFolder, `${context}.context.ts`)
  const screens = contextScreens(await Bun.file(join(cwd, contextFile)).text())
  if (screens.filesAsStorage) {
    throw new CommandError(`${context} gives ContextBase.open its storage as files, as files: localFiles(): its adapter is now storage, storage: localFiles(); files are folders served as they are, files: [{ path: '/docs', folder }]`)
  }
  if (screens.atAppPath) {
    throw new CommandError(`${context} serves an app or files at its site's app path, or newt cannot read where: that path takes its pages or one of them, never both; give them a path of their own, as { path: '/spa', … }`)
  }
  const pages = join(contextFolder, 'pages')
  return {
    backendFolder: relative(cwd, backend),
    context,
    contextFolder,
    pages,
    segments,
    modules: found.modules,
    pagesFile: join(pages, `${context}.pages.ts`),
    contextFile,
    wired: screens.pages,
    authenticates: screens.authenticate,
    siteApp: screens.siteApp,
  }
}

/** The page a piece is of, the first folder given, and its routes' file, from `cwd`: a piece needs its page, and a name. */
export async function pieceOfPage({ segments, pages }: FoundPages, cwd: string, given: string, usage: string): Promise<{ page: string, routesFile: string }> {
  const [page] = segments
  if (page === undefined || segments.length < 2) throw new CommandError(usage)
  const routesFile = join(pages, page, `${page}.page.routes.ts`)
  if (!await Bun.file(join(cwd, routesFile)).exists()) {
    throw new CommandError(`${page} is no page: it has no ${page}.page.routes.ts; add it first with newt add page ${given.split('/').slice(0, 2).join('/')}`)
  }
  return { page, routesFile }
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
    const text = await Bun.file(join(backend, CONTEXTS_FOLDER, name, `${name}.context.ts`)).text().catch(() => '')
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
    const text = await Bun.file(join(modulesFolder, folder, `${folder}.deps.ts`)).text().catch(() => '')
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
  return (classIn(ts.createSourceFile('module.ts', code, ts.ScriptTarget.Latest, true), className)?.members ?? []).flatMap(member => {
    if (ts.isConstructorDeclaration(member)) {
      return member.parameters.flatMap(parameter => ts.isParameterPropertyDeclaration(parameter, member) && ts.isIdentifier(parameter.name) ? [parameter.name.text] : [])
    }
    return member.name && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)) ? [member.name.text] : []
  })
}

/** `input`: the type its first input is written with (`string`), when it takes one; `inputName`, its name (`id`). */
export type UseCase = { inputs: number, input: string | null, inputName: string | null, returnsNothing: boolean }

/** A use case of a module's class in `code`, read from its method: how many inputs it takes, the type of the first, and whether it tells nothing; null when the class has no such method. */
export function useCaseOf(code: string, className: string, name: string): UseCase | null {
  const source = ts.createSourceFile('module.ts', code, ts.ScriptTarget.Latest, true)
  const method = classIn(source, className)?.members.find((member): member is ts.MethodDeclaration => ts.isMethodDeclaration(member) && ts.isIdentifier(member.name) && member.name.text === name)
  if (!method) return null
  const returned = method.type?.getText(source).replace(/\s+/g, '')
  const input = method.parameters[0]?.type?.getText(source).replace(/\s+/g, '') ?? null
  const first = method.parameters[0]?.name
  const inputName = first !== undefined && ts.isIdentifier(first) ? first.text : null
  return { inputs: method.parameters.length, input, inputName, returnsNothing: returned === 'Promise<void>' || returned === 'void' }
}

const LINE = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^#\s]*))/

/** The values an env file defines, as Bun reads them: with export, quotes and comments. */
export function envValues(text: string): Map<string, string> {
  const matches = text.split('\n').map(line => LINE.exec(line)).filter(match => match !== null)
  return new Map(matches.map(match => [match[1]!, match[2] ?? match[3] ?? match[4] ?? '']))
}
