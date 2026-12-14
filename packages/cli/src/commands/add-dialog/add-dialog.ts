import { join }          from 'node:path'
// --------------------------------------------------------
import { pieceNames }    from '../../names/names'
import { findPages }     from '../../project/project'
import { pieceOfPage }   from '../../project/project'
import { dialogTsx }     from '../../templates/pieces/pages-tsx'
import { CommandError }  from '../command'
import { defineCommand } from '../command'

const USAGE = 'newt add dialog takes the context, the page and the dialog\'s folder in it, as in newt add dialog ws/invoices/create-invoice'

export const ADD_DIALOG = defineCommand({
  name: 'add dialog',
  summary: 'Adds a dialog to a page, a folder of its own: the kit\'s Dialog, and what opens it',
  args: '<context>/<page>/…/<dialog>',
  options: {
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, ...rest] = args
    if (rest.length > 0) throw new CommandError(USAGE)
    const found = await findPages(given, cwd, options.backend, USAGE)
    await pieceOfPage(found, cwd, given!, USAGE)
    const dialog = pieceNames(found.segments.at(-1)!, 'a dialog')
    return {
      changes: [{ action: 'create', path: join(found.pages, ...found.segments, `${dialog.folder}.dialog.tsx`), content: dialogTsx(dialog) }],
      nextSteps: [
        `put it in what opens it, <${dialog.type}Dialog />, and open it with a button's on('click', ${dialog.camel}Dialog.open)`,
        `what it sends, an action beside it, newt add action ${given}/<action> --calls <module>.<useCase>, and its form, newt add form ${given}/<form> --action <action>`,
      ],
    }
  },
})
