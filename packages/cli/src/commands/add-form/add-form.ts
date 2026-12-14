import { join }          from 'node:path'
import { relative }      from 'node:path'
// --------------------------------------------------------
import { pieceNames }    from '../../names/names'
import { findPages }     from '../../project/project'
import { pieceOfPage }   from '../../project/project'
import { formTsx }       from '../../templates/pieces/pages-tsx'
import { CommandError }  from '../command'
import { defineCommand } from '../command'

const USAGE = 'newt add form takes the context, the page and the form\'s folder in it, and the action it sends, as in newt add form ws/invoice/rename-invoice --action rename-invoice'

export const ADD_FORM = defineCommand({
  name: 'add form',
  summary: 'Adds a form to a page, a folder of its own: what its action takes, bound field by field, sent to it',
  args: '<context>/<page>/…/<form> --action <action>',
  options: {
    action: { type: 'string', value: 'action', description: 'The action it sends: beside it, or in a folder above it' },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, ...rest] = args
    if (rest.length > 0 || options.action === undefined) throw new CommandError(USAGE)
    const found = await findPages(given, cwd, options.backend, USAGE)
    await pieceOfPage(found, cwd, given!, USAGE)
    const form = pieceNames(found.segments.at(-1)!, 'a form')
    const action = pieceNames(options.action, 'an action')
    const folder = join(found.pages, ...found.segments)
    // Its action: in its folder, or in one above it, up to its page's.
    const folders = found.segments.map((_, index) => join(found.pages, ...found.segments.slice(0, found.segments.length - index)))
    const holding = []
    for (const each of folders) {
      if (await Bun.file(join(cwd, each, `${action.folder}.action.ts`)).exists()) holding.push(each)
    }
    const [at] = holding
    if (at === undefined) {
      throw new CommandError(`${found.segments.join('/')} has no ${action.folder}.action.ts in its folder nor in one above it: add it first with newt add action ${given}/${action.folder} --calls <module>.<useCase>`)
    }
    const from = `${relative(folder, at) || '.'}/${action.folder}.action`
    return {
      changes: [{ action: 'create', path: join(folder, `${form.folder}.form.tsx`), content: formTsx(form, action, from.startsWith('.') ? from : `./${from}`) }],
      nextSteps: [
        `its fields, each bound to what ${action.type}Action takes, <Field label="…" bind={field(${action.type}Action, '…')} />, and its initial values`,
        `put it in what paints it, <${form.type}Form />; in a dialog, its done closes it`,
      ],
    }
  },
})
