import { join }            from 'node:path'
// --------------------------------------------------------
import type { FileChange } from '../../changes/apply-change/apply-change'
import type { FoundPages } from '../../project/project'
import { findPages }       from '../../project/project'
import { pagesGenWith }    from '../../project/project'
import { CONTEXT_TO_RUN }  from '../../templates/context/files/context-ts'
import { pageTsx }         from '../../templates/pieces/pages-tsx'
import { CommandError }    from '../command'
import { defineCommand }   from '../command'

const USAGE = 'newt add page takes the context and the page\'s path, as in newt add page ws/invoices or newt add page ws/invoices/[id]'

/** Where newt's contexts say where their migrations are: their pages' folder goes after it. */
const MIGRATIONS_LINE = 'const MIGRATIONS_FOLDER'

/**
 * Its context's file, giving its base its pages, as pages.md says, once: its open, once the context is made, before it
 * hands it to run. None when it gives them already.
 */
function pagesWiring({ contextFile, contextCode, wired, authenticates }: FoundPages): FileChange[] {
  if (wired) return []
  const folder = 'const PAGES = join(import.meta.dir, \'pages\')'
  const options = authenticates ? '{ ui: basecoat, context, authenticate }' : '{ ui: basecoat, context }'
  return [
    contextCode.includes(MIGRATIONS_LINE)
      ? { action: 'insert-lines', path: contextFile, anchor: MIGRATIONS_LINE, position: 'after', lines: [folder], imports: ['import { join } from \'node:path\''] }
      : { action: 'insert-lines', path: contextFile, anchor: 'export class', position: 'before', lines: [folder, ''], imports: ['import { join } from \'node:path\''] },
    {
      action: 'insert-lines',
      path: contextFile,
      anchor: CONTEXT_TO_RUN,
      position: 'before',
      lines: [`    context.base.pages = await pagesAt(PAGES, base.site.app, ${options})`],
      imports: ['import { pagesAt } from \'@newt-js/core/http\'', 'import { basecoat } from \'@newt-js/ui-basecoat\''],
    },
  ]
}

export const ADD_PAGE = defineCommand({
  name: 'add page',
  summary: 'Adds a page to a context\'s pages, at the path its folders say, composed of the kit',
  args: '<context>/<path>',
  options: {
    title: { type: 'string', value: 'title', description: 'Its title, as its card says it; its folder\'s words by default' },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, ...rest] = args
    if (rest.length > 0) throw new CommandError(USAGE)
    const found = await findPages(given, cwd, options.backend, USAGE)
    const { pages, inside } = found
    const last = inside.split('/').filter(each => each !== '' && !each.startsWith('[')).at(-1) ?? 'home'
    const title = options.title ?? `${last[0]!.toUpperCase()}${last.slice(1).replaceAll('-', ' ')}`
    const path = `/${inside.replace(/\[(\w+)\]/g, ':$1')}`
    const gen = join(pages, 'pages.gen.ts')
    const paths = await pagesGenWith(join(cwd, gen), path)
    return {
      changes: [
        { action: 'create', path: join(pages, inside, 'page.tsx'), content: pageTsx(title) },
        // Its path in pages.gen.ts at once, for href: pagesAt would write it only as it runs.
        ...paths === null ? [] : [{ action: 'replace-line' as const, path: gen, line: paths.line, with: paths.with, imports: [] }],
        ...pagesWiring(found),
      ],
      nextSteps: [
        'compose it of the kit\'s components: @newt-js/ui-basecoat, never HTML nor styles of its own',
        'what it shows that changes on its own, newt add region; what it changes, newt add action',
        `link to it with href('${path}'), from pages.gen.ts`,
        ...found.wired || found.authenticates ? [] : [`give its pages who asks: pagesAt's authenticate, in ${found.contextFile}, as its API knows them`],
      ],
    }
  },
})
