import { join }          from 'node:path'
// --------------------------------------------------------
import { pieceNames }    from '../../names/piece-names/piece-names'
import { findPages }     from '../../project/find-pages/find-pages'
import { needsPage }     from '../../project/find-pages/find-pages'
import { regionTsx }     from '../../templates/pages/pages-tsx'
import { defineCommand } from '../command'
import { CommandError }  from '../command-error/command-error'

const USAGE = 'newt add region takes the context and the page\'s path, and the region, as in newt add region ws/invoices invoice-rows'

export const ADD_REGION = defineCommand({
  name: 'add region',
  summary: 'Adds a region to a page: painted with it, and again on its own as its signals change or its events happen',
  args: '<context>/<path> <region>',
  options: {
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, name, ...rest] = args
    if (name === undefined || rest.length > 0) throw new CommandError(USAGE)
    const found = await findPages(given, cwd, options.backend, USAGE)
    needsPage(found, given!)
    const { pages, inside } = found
    const region = pieceNames(name, 'a region')
    return {
      changes: [{ action: 'create', path: join(pages, inside, `${region.folder}.region.tsx`), content: regionTsx(region) }],
      nextSteps: [
        `its signals, a schema: what the page sends it, bound with field(${region.type}, '…')`,
        'what it reads, from a module its render takes: { modules: { … } }: RegionProps<{ … }>; it changes nothing',
        `the events that have it painted again, in on: ['<module>.*']`,
        `put it in its page, <${region.type} />, and test it with pagesTester's region(${region.type}, { … })`,
      ],
    }
  },
})
