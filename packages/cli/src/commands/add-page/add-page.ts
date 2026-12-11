import { join }          from 'node:path'
// --------------------------------------------------------
import { findPages }     from '../../project/find-pages/find-pages'
import { pagesGenWith }  from '../../project/find-pages/find-pages'
import { pageTsx }       from '../../templates/pages/pages-tsx'
import { defineCommand } from '../command'
import { CommandError }  from '../command-error/command-error'

const USAGE = 'newt add page takes the context and the page\'s path, as in newt add page ws/invoices or newt add page ws/invoices/[id]'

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
    const { pages, inside } = await findPages(given, cwd, options.backend, USAGE)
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
      ],
      nextSteps: [
        'compose it of the kit\'s components: @newt-js/ui-basecoat, never HTML nor styles of its own',
        'what it shows that changes on its own, newt add region; what it changes, newt add action',
        `link to it with href('${path}'), from pages.gen.ts`,
      ],
    }
  },
})
