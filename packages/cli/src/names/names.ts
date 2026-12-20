import { CommandError } from '../commands/command'

export const RESERVED_WORDS = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export',
  'extends', 'false', 'finally', 'for', 'function', 'if', 'implements', 'import', 'in', 'instanceof', 'interface', 'let', 'new', 'null',
  'package', 'private', 'protected', 'public', 'return', 'static', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var',
  'void', 'while', 'with', 'yield', 'arguments', 'eval', 'undefined', 'constructor',
])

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

function isBackendName(text: string): boolean {
  return text.length <= MAX_LENGTH && BACKEND_NAME.test(text) && !TAKEN.has(text)
}

export function checkedName(name: string): string {
  if (isBackendName(name)) return name
  throw new CommandError(`'${name}' cannot name a folder and a package: use lowercase letters, digits and - . _ ~, as in '${packageNameOf(name)}'`)
}

const FALLBACK = 'backend'

export function packageNameOf(text: string): string {
  const name = text.toLowerCase().replace(/[^a-z0-9._~-]+/g, '-').replace(/^[._~-]+|[._~-]+$/g, '').slice(0, MAX_LENGTH)
  if (isBackendName(name)) return name
  const dashed = name.replace(/[._~]+/g, '-')
  return isBackendName(dashed) ? dashed : FALLBACK
}

export type ContextNames = { folder: string, type: string, camel: string, env: string }

const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1)

const camel = (words: string[]) => words.map((word, at) => at === 0 ? word : capital(word)).join('')

export function contextNames(name: string): ContextNames {
  if (!KEBAB.test(name)) {
    throw new CommandError(`'${name}' cannot name a context: lowercase words joined by -, as in shop or web-session`)
  }
  const words = name.split('-')
  return { folder: name, type: words.map(capital).join(''), camel: camel(words), env: words.join('_').toUpperCase() }
}

export type ModuleNames = { folder: string, module: string, name: string, type: string, table: string, migration: string, words: string, plural: string, path: string }

const MAX_TABLE = 63

const MAX_TYPE = 50

const CONTEXT_MEMBERS = new Set(['name', 'base', 'start', 'stopWorker', 'close', 'stop'])

const IRREGULAR: Record<string, string> = { child: 'children', person: 'people', man: 'men', woman: 'women', mouse: 'mice', goose: 'geese', foot: 'feet', tooth: 'teeth', quiz: 'quizzes', news: 'news', series: 'series', species: 'species' }

const pluralOf = (word: string) => IRREGULAR[word] ?? (/sis$/.test(word) ? `${word.slice(0, -2)}es`
  : /(s|x|z|ch|sh)$/.test(word) ? `${word}es` : /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`)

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
  const [module, type, table] = [camel(words), words.map(capital).join(''), words.join('_')]
  if (RESERVED_WORDS.has(module)) refuse('it is a word JavaScript keeps for itself; name it by what it holds')
  if (TEMPLATE_VARIABLES.has(module) || TEMPLATE_VARIABLES.has(camel(plural)) || TEMPLATE_TYPES.has(type)) {
    refuse("its code would take a name newt's generated code uses for something else; name it by what it holds")
  }
  if (CONTEXT_MEMBERS.has(module)) refuse(`its context holds each module as a field, and ${module} is already one of a context's; name it by what it holds`)
  if (folder === 'newt' || folder.startsWith('newt-')) refuse("its table would start with newt_, and those tables are newt's own")
  if (plural.join('-') === 'files') refuse("its endpoints would be under /<context>/api/files, where the context's files are served; name it by what it holds")
  if (table.length > MAX_TABLE) refuse(`its table, ${table}, would have more than ${MAX_TABLE} characters, more than databases take`)
  if (type.length > MAX_TYPE) refuse(`its code would call it ${type}, of more than ${MAX_TYPE} characters, too long for lines of 160; name it in fewer words`)
  return {
    folder,
    module,
    name: module,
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

export function pieceNames(name: string, kind: string): PieceNames {
  if (!KEBAB.test(name)) {
    throw new CommandError(`'${name}' cannot name ${kind}: lowercase words joined by -, as in ${EXAMPLES[kind] ?? 'price-changed'}`)
  }
  const words = name.split('-')
  return { folder: name, camel: camel(words), type: words.map(capital).join(''), words: words.join(' ') }
}

const MODULE_MEMBERS = ['name', 'useCaseRunner', 'on', 'deps', 'events']

export function useCaseNames(name: string): PieceNames {
  const useCase = pieceNames(name, 'a use case')
  if (MODULE_MEMBERS.includes(useCase.camel) || RESERVED_WORDS.has(useCase.camel)) {
    throw new CommandError(`'${name}' cannot name a use case: ${useCase.camel} is a name every module or JavaScript keeps; name it by what it does`)
  }
  return useCase
}
