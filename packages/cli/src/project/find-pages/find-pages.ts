import { join }            from 'node:path'
import { relative }        from 'node:path'
// --------------------------------------------------------
import { CommandError }    from '../../commands/command-error/command-error'
import { CONTEXTS_FOLDER } from '../backend-contexts/backend-contexts'
import { backendContexts } from '../backend-contexts/backend-contexts'
import { findBackend }     from '../find-backend/find-backend'

/** A folder of pages: `invoices`, or a param of its path, `[id]`. */
const SEGMENT = /^([a-z][a-z0-9]*(-[a-z0-9]+)*|\[[a-z][A-Za-z0-9]*\])$/

/**
 * A folder of a context's pages: the context's folder and its `pages/` (from `cwd`), the folder inside it, its depth,
 * and the modules of the context.
 */
export type FoundPages = { contextFolder: string, pages: string, inside: string, depth: number, modules: string[], hasPage: boolean }

/** A folder of a context's pages, from `<context>/<path>`: `ws/invoices/[id]`; `ws` alone, its first page. */
export async function findPages(given: string | undefined, cwd: string, backendGiven: string | undefined, usage: string): Promise<FoundPages> {
  const [context, ...segments] = given?.split('/').filter(each => each !== '') ?? []
  if (context === undefined) throw new CommandError(usage)
  const wrong = segments.find(each => !SEGMENT.test(each))
  if (wrong !== undefined) {
    throw new CommandError(`'${wrong}' cannot be a folder of pages: lowercase words joined by -, as in invoices, or a param, as in [id]`)
  }
  const backend = await findBackend(cwd, backendGiven)
  const found = (await backendContexts(backend)).find(each => each.name === context)
  if (!found) throw new CommandError(`The backend has no context ${context}: add it with newt add context ${context}`)
  const contextFolder = relative(cwd, join(backend, CONTEXTS_FOLDER, context))
  const pages = join(contextFolder, 'pages')
  if (!await Bun.file(join(cwd, pages, 'layout.tsx')).exists()) {
    throw new CommandError(`The context ${context} has no pages: its pages/ has no layout.tsx, and its context gives no pagesAt(…)`)
  }
  const inside = segments.join('/')
  const hasPage = await Bun.file(join(cwd, pages, inside, 'page.tsx')).exists()
  return { contextFolder, pages, inside, depth: segments.length, modules: found.modules, hasPage }
}

/** A region or an action is a page's: in a folder with no page.tsx, nothing would show it nor send it. */
export function needsPage({ hasPage, inside }: FoundPages, given: string): void {
  if (!hasPage) throw new CommandError(`${inside === '' ? 'The pages\' folder' : inside} has no page.tsx: add it first with newt add page ${given}`)
}

/**
 * The union of a context's `pages.gen.ts`, as it is and with one more path, as pagesAt would write it, so `href` takes
 * it at once; null when it has it already, or there is no such file yet, which pagesAt writes as it runs.
 */
export async function pagesGenWith(file: string, path: string): Promise<{ line: string, with: string } | null> {
  const text = await Bun.file(file).text().catch(() => null)
  const found = text === null ? null : /export type PagePath =((?:\n {2}\| '[^']*')*| never)\n/.exec(text)
  if (found === null) return null
  const paths = [...found[1]!.matchAll(/'([^']*)'/g)].map(each => each[1]!)
  if (paths.includes(path)) return null
  const union = [...paths, path].sort().map(each => `\n  | '${each}'`).join('')
  return { line: found[0].trim(), with: `export type PagePath =${union}` }
}
