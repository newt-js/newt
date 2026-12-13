import { CommandError } from '../commands/command'

export const RESERVED_WORDS = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export',
  'extends', 'false', 'finally', 'for', 'function', 'if', 'implements', 'import', 'in', 'instanceof', 'interface', 'let', 'new', 'null',
  'package', 'private', 'protected', 'public', 'return', 'static', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var',
  'void', 'while', 'with', 'yield', 'arguments', 'eval', 'undefined', 'constructor',
])

/** Names newt's module templates use for their own variables, members and imports. */
export const TEMPLATE_VARIABLES = new Set([
  'module', 'base', 'router', 'events', 'deps', 'input', 'criteria', 'sort', 'page', 'found', 'orderBy', 'each', 'context',
  'database', 'created', 'response', 'posted', 'read', 'request', 'id', 'z', 'name', 'on',
  'queued', 'first', 'second', 'opened', 'signedIn', 'described', 'uses', 'composed',
])

export const TEMPLATE_TYPES = new Set([
  'Entity', 'EntityInput', 'Module', 'Repository', 'Page', 'PageRequest', 'UseCase', 'ContextBase', 'HttpRouter', 'Uuid', 'Platform',
  'BoundedContext', 'TestContext', 'MemoryCluster', 'MemoryDatabase', 'NotFoundError', 'Error', 'Promise', 'Response', 'Request',
])

const BACKEND_NAME = /^[a-z0-9]([a-z0-9._~-]*[a-z0-9])?$/

const TAKEN = new Set(['node_modules'])

const MAX_LENGTH = 214

/** A name that is both a folder and a package name: lowercase letters, digits and - . _ ~, a letter or a digit at each end. */
function isBackendName(text: string): boolean {
  return text.length <= MAX_LENGTH && BACKEND_NAME.test(text) && !TAKEN.has(text)
}

/** The name, when it can name both a folder and a package; else a CommandError that says one that would. */
export function checkedName(name: string): string {
  if (!isBackendName(name)) {
    throw new CommandError(`'${name}' cannot name a folder and a package: use lowercase letters, digits and - . _ ~, as in '${packageNameOf(name)}'`)
  }
  return name
}

const FALLBACK = 'backend'

/** A valid package name made from any text, a folder's name: `My Shop` is `my-shop`. */
export function packageNameOf(text: string): string {
  const name = text.toLowerCase().replace(/[^a-z0-9._~-]+/g, '-').replace(/^[._~-]+|[._~-]+$/g, '').slice(0, 214)
  if (isBackendName(name)) return name
  const dashed = name.replace(/[._~]+/g, '-')
  return isBackendName(dashed) ? dashed : FALLBACK
}

export type ContextNames = { folder: string, type: string, camel: string, env: string }

const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

/** A context's names from its folder's, `web-session`: `WebSession`, `webSession` and `WEB_SESSION`. */
export function contextNames(name: string): ContextNames {
  if (!KEBAB.test(name)) {
    throw new CommandError(`'${name}' cannot name a context: lowercase words joined by -, as in shop or web-session`)
  }
  const words = name.split('-')
  const type = words.map(word => word[0]!.toUpperCase() + word.slice(1)).join('')
  return { folder: name, type, camel: type[0]!.toLowerCase() + type.slice(1), env: words.join('_').toUpperCase() }
}

/**
 * Every name a module goes by: `module` (and `name`, for its use cases, events and
 * queues), `type` and `plural` in its code; `table`; `migration`, its table's in a
 * file's name; `path`, its routes'.
 */
export type ModuleNames = { folder: string, module: string, name: string, type: string, table: string, migration: string, words: string, plural: string, path: string }

const MAX_TABLE = 63

/** The longest a module's name may be in its code: newt keeps its lines to 160. */
const MAX_TYPE = 50

/** What a context already is, its name, its base and how it starts and stops: its modules are fields of it too. */
const CONTEXT_MEMBERS = new Set(['name', 'base', 'start', 'stopWorker', 'close', 'stop'])

const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1)

const camel = (words: string[]) => words.map((word, at) => at === 0 ? word : capital(word)).join('')

/** The plurals the rules below get wrong; any other is given with --plural. */
const IRREGULAR: Record<string, string> = { child: 'children', person: 'people', man: 'men', woman: 'women', mouse: 'mice', goose: 'geese', foot: 'feet', tooth: 'teeth', quiz: 'quizzes', news: 'news', series: 'series', species: 'species' }

const pluralOf = (word: string) => IRREGULAR[word] ?? (/sis$/.test(word) ? `${word.slice(0, -2)}es`
  : /(s|x|z|ch|sh)$/.test(word) ? `${word}es` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`)

/**
 * Every name a module goes by, from its folder's, `price-change`: `priceChange`,
 * `PriceChange`, `price_change`, `priceChanges`, `price-changes`. `plural`, in the
 * folder's form, is given when English's rules miss it.
 */
export function moduleNames(folder: string, given?: string): ModuleNames {
  if (!KEBAB.test(folder)) {
    throw new CommandError(`'${folder}' cannot name a module: lowercase words joined by -, as in order or oauth-signing-key`)
  }
  if (given !== undefined && !KEBAB.test(given)) {
    throw new CommandError(`'${given}' cannot be the plural of ${folder}: lowercase words joined by -, as in people or sales-people`)
  }
  const words = folder.split('-')
  const plural = given?.split('-') ?? [...words.slice(0, -1), pluralOf(words.at(-1)!)]
  const refuse = (why: string) => {
    throw new CommandError(`'${folder}' cannot name a module: ${why}`)
  }
  if (RESERVED_WORDS.has(camel(words))) refuse('it is a word JavaScript keeps for itself; name it by what it holds')
  if (TEMPLATE_VARIABLES.has(camel(words)) || TEMPLATE_VARIABLES.has(camel(plural)) || TEMPLATE_TYPES.has(capital(camel(words)))) {
    refuse("its code would take a name newt's generated code uses for something else; name it by what it holds")
  }
  if (CONTEXT_MEMBERS.has(camel(words))) refuse(`its context holds each module as a field, and ${camel(words)} is already one of a context's; name it by what it holds`)
  if (folder === 'newt' || folder.startsWith('newt-')) refuse("its table would start with newt_, and those tables are newt's own")
  if (plural.join('-') === 'files') refuse("its routes would be under /<context>/api/files, where the context's files are served; name it by what it holds")
  const table = words.join('_')
  if (table.length > MAX_TABLE) refuse(`its table, ${table}, would have more than ${MAX_TABLE} characters, more than databases take`)
  const type = capital(camel(words))
  if (type.length > MAX_TYPE) refuse(`its code would call it ${type}, of more than ${MAX_TYPE} characters, too long for lines of 160; name it in fewer words`)
  return {
    folder,
    module: camel(words),
    name: camel(words),
    type,
    table,
    migration: table,
    words: words.join(' '),
    plural: camel(plural),
    path: plural.join('-'),
  }
}

export type PieceNames = { folder: string, camel: string, type: string, words: string }

const EXAMPLES: Record<string, string> = {
  'an event': 'shipped or price-changed',
  'an error': 'not-paid or order-already-paid',
  'a value object': 'email or postal-code',
  'a service': 'send-email or exchange-rates',
  'a use case': 'ship or mark-paid',
  'a feature': 'clients or price-changes',
}

/** The names of a piece of a module (an event, an error, a value object, a service) from its file's, `price-changed`. */
export function pieceNames(name: string, kind: string): PieceNames {
  if (!KEBAB.test(name)) {
    throw new CommandError(`'${name}' cannot name ${kind}: lowercase words joined by -, as in ${EXAMPLES[kind] ?? 'price-changed'}`)
  }
  const words = name.split('-')
  const type = words.map(capital).join('')
  return { folder: name, camel: type[0]!.toLowerCase() + type.slice(1), type, words: words.join(' ') }
}

/** What every module has, from Module or from newt's template. */
const MODULE_MEMBERS = ['name', 'useCaseRunner', 'on', 'deps', 'events']

/** The names of a use case, from its file's, `mark-paid`; never one a module or JavaScript keeps. */
export function useCaseNames(name: string): PieceNames {
  const useCase = pieceNames(name, 'a use case')
  if (MODULE_MEMBERS.includes(useCase.camel) || RESERVED_WORDS.has(useCase.camel)) {
    throw new CommandError(`'${name}' cannot name a use case: ${useCase.camel} is a name every module or JavaScript keeps; name it by what it does`)
  }
  return useCase
}
