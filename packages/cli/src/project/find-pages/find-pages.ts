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
export type FoundPages = { contextFolder: string, pages: string, inside: string, depth: number, modules: string[] }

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
  return { contextFolder, pages, inside: segments.join('/'), depth: segments.length, modules: found.modules }
}
