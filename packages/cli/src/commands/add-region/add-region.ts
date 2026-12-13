import { join }           from 'node:path'
// --------------------------------------------------------
import { pieceNames }     from '../../names/names'
import { findPages }      from '../../project/project'
import { pieceOfPage }    from '../../project/project'
import { pageRoutesHead } from '../../templates/pieces/pages-tsx'
import { regionTsx }      from '../../templates/pieces/pages-tsx'
import { pagePiece }      from '../add-page/page-piece'
import { CommandError }   from '../command'
import { defineCommand }  from '../command'

const USAGE = 'newt add region takes the context, the page and the region\'s folder in it, as in newt add region ws/invoices/invoice-rows'

export const ADD_REGION = defineCommand({
  name: 'add region',
  summary: 'Adds a region to a page, a folder of its own: painted with it, and again on its own, at its GET, as its signals change or its events happen',
  args: '<context>/<page>/…/<region>',
  options: {
    path: { type: 'string', value: 'path', description: 'Its GET, under its page\'s path: /<region> by default' },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, ...rest] = args
    if (rest.length > 0) throw new CommandError(USAGE)
    const found = await findPages(given, cwd, options.backend, USAGE)
    const { page, routesFile } = await pieceOfPage(found, cwd, given!, USAGE)
    const region = pieceNames(found.segments.at(-1)!, 'a region')
    const folder = join(found.pages, ...found.segments)
    const route = pagePiece(options.path, region.folder)
    return {
      changes: [
        { action: 'create', path: join(folder, `${region.folder}.region.tsx`), content: regionTsx(region) },
        {
          action: 'insert-lines',
          path: routesFile,
          anchor: pageRoutesHead(pieceNames(page, 'a page')),
          position: 'after',
          lines: [`  page.get('${route}', ${region.type}Region)`],
          imports: [`import { ${region.type}Region } from './${found.segments.slice(1).join('/')}/${region.folder}.region'`],
        },
      ],
      nextSteps: [
        `its signals, a schema: what the page sends it, bound with field(${region.type}Region, '…')`,
        'what it reads, from a module its render takes: { modules: { … } }: RegionProps<{ … }>; it changes nothing',
        `the events that have it painted again, in on: ['<module>.*']`,
        `put it in what paints it, <${region.type}Region />, and test it with pagesTester's region(${region.type}Region, { … })`,
      ],
    }
  },
})
