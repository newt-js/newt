import type { JSONSchema }                        from '@typescript-eslint/utils'
import type { ParserServicesWithTypeInformation } from '@typescript-eslint/utils'
import { TSESLint }                               from '@typescript-eslint/utils'
import { TSESTree }                               from '@typescript-eslint/utils'
import { readFileSync }                           from 'node:fs'
import { realpathSync }                           from 'node:fs'
import { statSync }                               from 'node:fs'
import { basename }                               from 'node:path'
import { dirname }                                from 'node:path'
import { isAbsolute }                             from 'node:path'
import { posix }                                  from 'node:path'
import { resolve }                                from 'node:path'
import { default as ts }                          from 'typescript'

/** What a rule of newt is given: its options, the file and the source it reads. */
export type Context = Readonly<TSESLint.RuleContext<string, readonly unknown[]>>

/** What TypeScript says of the file, when typescript-eslint builds a program (the preset does): its checker, and its nodes for ESLint's. */
export function typesOf(context: Context): { checker: ts.TypeChecker | undefined, map: ParserServicesWithTypeInformation['esTreeNodeToTSNodeMap'] | undefined } {
  const services = context.sourceCode.parserServices as Partial<ParserServicesWithTypeInformation> | undefined
  return { checker: services?.program?.getTypeChecker(), map: services?.esTreeNodeToTSNodeMap }
}

/** The options of a rule that reads the folder of the contexts: that folder, as the preset gives it. */
export const FOLDER_SCHEMA: JSONSchema.JSONSchema4[] = [{ type: 'object', properties: { folder: { type: 'string' } }, required: ['folder'], additionalProperties: false }]

/** The paths a module's own routes start with, by English's rules: `/tasks` of `task`; one with another plural is let be. */
export function pluralsOf(module: string): string[] {
  return [`${module}s`, `${module}es`, module.replace(/y$/, 'ies')]
}

/** Where a file of a module is: its context's folder, its module, and its path inside the module. */
type Place = { context: string, module: string, inside: string }

/** That two places are in one module: of one context and one name. */
export function sameModule(one: Place, other: Place): boolean {
  return one.context === other.context && one.module === other.module
}

/** A file's path with forward slashes, whatever the system. */
export function slashed(path: string): string {
  return path.replaceAll('\\', '/')
}

/** `price-change` → `priceChange`: a module's name from its folder's. */
export function camelCase(kebab: string): string {
  return kebab.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())
}

/** `price-change` → `PriceChange`: the name of a module's classes, from its folder's. */
export function pascalCase(kebab: string): string {
  const camel = camelCase(kebab)
  return `${camel.charAt(0).toUpperCase()}${camel.slice(1)}`
}

/** A folder as an absolute path with forward slashes and no trailing one: a relative one is read from `base`. */
export function absolute(folder: string, base: string): string {
  return slashed(resolve(base, slashed(folder))).replace(/(?<=.)\/$/, '')
}

/**
 * An absolute path as it really is, with forward slashes: through the links on its way,
 * so two ways of writing it compare equal (on macOS the temporary folders are under
 * `/var`, a link to `/private/var`). The part of it that is not there (an import without
 * its extension) is kept as it is; a relative path too.
 */
export function real(path: string): string {
  if (!isAbsolute(path)) return path
  const rest: string[] = []
  for (let at = path; ;) {
    try {
      return posix.join(slashed(realpathSync(at)), ...rest)
    } catch {
      const parent = dirname(at)
      if (parent === at) return path
      rest.unshift(basename(at))
      at = parent
    }
  }
}

/** The project's root, from which a `modules/` folder is read: the preset's `root`, or ESLint's cwd without one. */
export function rootOf(context: Context): string {
  const settings = context.settings as { newt?: { root?: string } } | undefined
  return real(absolute(settings?.newt?.root ?? context.cwd, context.cwd))
}

/** A file's path from the project's `root` (absolute), with a leading slash; the path as it is outside it. */
function inProject(file: string, root: string): string {
  const path = slashed(file)
  return root && path.startsWith(`${root}/`) ? path.slice(root.length) : path
}

/**
 * Where a file of a module is, `<context>/modules/<module>/`: its context (the folder that
 * holds `modules/`), its module, and its path inside the module (`''` for the module's
 * folder, which an import names its `index.ts` by). `null` for a file of no
 * module. The path is read from the project's root, so a project that lives inside a
 * folder named `modules` is not mistaken for one; a `modules/` at the project's root has
 * the project itself as its context (`.`).
 */
export function modulePlace(file: string, root = ''): Place | null {
  const whole = real(slashed(file))
  const path = inProject(whole, root)
  const inRoot = path !== whole
  const top = inRoot ? /^\/modules\/([^/]+)(?:\/(.+))?$/.exec(path) : null
  if (top) return { context: '.', module: top[1]!, inside: top[2] ?? '' }
  const inContext = /\/([^/]+)\/modules\/([^/]+)(?:\/(.+))?$/.exec(path)
  return inContext ? { context: inContext[1]!, module: inContext[2]!, inside: inContext[3] ?? '' } : null
}

/**
 * A module's entry, the only file of it another module, context or app imports: its
 * `index.ts`, named by its path or by the module's folder.
 */
export function isModuleEntry(inside: string): boolean {
  return inside === '' || inside === 'index'
}

/** Where a file directly in the folder of the contexts is: in no context, and one no context may import. */
export const ROOT = '(root)'

/**
 * The context a path is in, when contexts are the folders of `contexts` (absolute):
 * `…/contexts/shop/…` is in `shop`, and so is the folder itself. A file directly in
 * `contexts` is in `ROOT`. `null` for a path outside it.
 */
export function contextOf(file: string, contexts: string): string | null {
  const path = real(slashed(file))
  const folder = real(contexts)
  if (!path.startsWith(`${folder}/`)) return null
  const [name, ...rest] = path.slice(folder.length + 1).split('/') as [string, ...string[]]
  if (rest.length > 0 || isFolder(path)) return name
  return /\.[^./]+$/.test(name) || isFile(path) ? ROOT : name
}

function isFolder(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false
}

/** That a file is there, with one of the extensions an import may leave out. */
function isFile(path: string): boolean {
  return ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'].some(extension => statSync(`${path}${extension}`, { throwIfNoEntry: false })?.isFile())
}

/**
 * The module a path is in, when contexts are the folders of `contexts` (absolute):
 * `…/contexts/panel/modules/workspace/…` is in `workspace` of `panel`, and so is the
 * folder itself (`inside` is `''`). `null` for a path in no module.
 */
export function moduleOfContext(file: string, contexts: string): Place | null {
  const path = real(slashed(file))
  const folder = real(contexts)
  if (!path.startsWith(`${folder}/`)) return null
  const [context, modules, module, ...rest] = path.slice(folder.length + 1).split('/')
  if (context === undefined || modules !== 'modules' || !module) return null
  return { context, module, inside: rest.join('/') }
}

/**
 * Where a file is in its context's app: the context, and its path inside `app/` (`features/clients/clients.tsx`),
 * when contexts are the folders of `folder` as the rule's options write it.
 * `null` for a file in no app.
 */
export function appPlaceOf(context: Context, folder: string): { context: string, inside: string } | null {
  const contexts = real(absolute(folder, rootOf(context)))
  const own = contextOf(context.physicalFilename, contexts)
  if (!own || own === ROOT) return null
  const app = `${contexts}/${own}/app/`
  const file = real(slashed(context.physicalFilename))
  return file.startsWith(app) ? { context: own, inside: file.slice(app.length) } : null
}

/**
 * A reader of files that reads each one again only when it changes: `read` gets its text
 * (`''` for a file that is not there) and its path.
 */
export function keptBy<T>(read: (text: string, file: string) => T): (file: string) => T {
  const kept = new Map<string, { stamp: number, value: T }>()
  return file => {
    const stats = statSync(file, { throwIfNoEntry: false })
    const stamp = stats?.isFile() ? stats.mtimeMs : 0
    const known = kept.get(file)
    if (known?.stamp === stamp) return known.value
    const value = read(stamp ? readFileSync(file, 'utf8') : '', file)
    kept.set(file, { stamp, value })
    return value
  }
}

/** The files a file's text imports by a relative path, as the paths they point at. */
export function relativeImports(text: string, file: string): string[] {
  return ts.preProcessFile(text, true, true).importedFiles.map(each => each.fileName).filter(specifier => specifier.startsWith('.')).map(specifier => target(file, specifier))
}

/** The file a relative import points at. */
export function target(file: string, specifier: string): string {
  return posix.normalize(posix.join(posix.dirname(slashed(file)), specifier))
}

/**
 * The file an import points at, without the extension it may be written with: a relative
 * one from the importing file, an alias by the `paths` of the project's tsconfig (only
 * when typescript-eslint builds a program: the preset does). `null` for a package.
 */
export function resolved(context: Context, specifier: string): string | null {
  const path = specifier.startsWith('.') ? target(context.filename, specifier) : specifier.startsWith('/') ? slashed(specifier) : aliased(context, specifier)
  return path?.replace(/\.[cm]?[jt]sx?$/, '') ?? null
}

/** Whether a path is an alias of the tsconfig's `paths`: one of the project's files, named as the project names it. */
export function isAlias(context: Context, specifier: string): boolean {
  return !specifier.startsWith('.') && !specifier.startsWith('/') && aliased(context, specifier) !== null
}

/**
 * The file an alias of the tsconfig's `paths` points at: the first one it lists, by the
 * longest pattern that matches, from the `baseUrl` if there is one and the tsconfig's
 * folder if not, as TypeScript does.
 */
function aliased(context: Context, specifier: string): string | null {
  const options = context.sourceCode.parserServices?.program?.getCompilerOptions()
  // `pathsBasePath` is TypeScript's own, unlisted in its types: the tsconfig's folder, which `paths` is read from without a `baseUrl`.
  const base = options?.baseUrl ?? (options?.pathsBasePath as string | undefined)
  if (!base || !options?.paths) return null
  const matches = Object.entries(options.paths).flatMap(([pattern, list]) => {
    const first = Array.isArray(list) ? list[0] : undefined
    if (typeof first !== 'string') return []
    const [prefix = '', suffix] = pattern.split('*')
    if (suffix === undefined) return pattern === specifier ? [{ prefix, path: first }] : []
    const fits = specifier.startsWith(prefix) && specifier.endsWith(suffix) && specifier.length >= prefix.length + suffix.length
    return fits ? [{ prefix, path: first.replace('*', specifier.slice(prefix.length, specifier.length - suffix.length)) }] : []
  })
  const [best] = matches.sort((a, b) => b.prefix.length - a.prefix.length)
  return best ? posix.normalize(posix.join(slashed(base), best.path)) : null
}

/**
 * The visitor of every way a file names another: `import` and `export … from`, `import()`
 * (an expression or a type), `import x = require()` and `require()`. `check` gets the
 * node and the path, when it is written as a plain string.
 */
export function importsOf(check: (node: TSESTree.Node, specifier: string) => void): TSESLint.RuleListener {
  const named = (node: TSESTree.Node | null | undefined) => {
    if (node?.type === 'Literal' && typeof node.value === 'string') {
      check(node, node.value)
    } else if (node?.type === 'TemplateLiteral' && node.expressions.length === 0 && node.quasis[0]?.value.cooked != null) {
      check(node, node.quasis[0].value.cooked)
    }
  }
  return {
    ImportDeclaration: node => named(node.source),
    ExportNamedDeclaration: node => named(node.source),
    ExportAllDeclaration: node => named(node.source),
    ImportExpression: node => named(node.source),
    TSImportType: node => named(node.source),
    TSExternalModuleReference: node => named(node.expression),
    "CallExpression[callee.type='Identifier'][callee.name='require']": (node: TSESTree.CallExpression) => named(node.arguments[0]),
  }
}

/**
 * Whether a file is one of a context's pages, as `pagesAt` reads them: anything under a `pages/` folder of a context,
 * `src/contexts/ws/pages/contacts/contacts.page.tsx`.
 */
export function inPages(file: string): boolean {
  return /\/contexts\/[^/]+\/pages\//.test(slashed(file))
}

/** Whether a file is one of a context's own components, with its styles: in `pages/components/ui/<name>/`. */
export function inUi(file: string): boolean {
  return /\/contexts\/[^/]+\/pages\/components\/ui\/[^/]+\//.test(file)
}
