import { basename }         from 'node:path'
import { join }             from 'node:path'
// --------------------------------------------------------
import { moduleNames }      from '../../names/names'
import { pieceNames }       from '../../names/names'
import type { UseCase }     from '../../project/project'
import { findPages }        from '../../project/project'
import { pieceOfPage }      from '../../project/project'
import { useCaseOf }        from '../../project/project'
import type { ActionInput } from '../../templates/pieces/pages-tsx'
import { actionTs }         from '../../templates/pieces/pages-tsx'
import { pageRoutesHead }   from '../../templates/pieces/pages-tsx'
import { pagePiece }        from '../add-page/page-piece'
import { CommandError }     from '../command'
import { defineCommand }    from '../command'

/**
 * What an action sends its use case, from how the use case takes it: its input's schema, `ContactCreateInput`, when the
 * module's contract gives it under the name of its type; nothing; or a string, a number or a boolean, by its name.
 * Anything else an action cannot send as it is: it says so.
 */
async function inputOf(found: UseCase, contractFile: string, called: string): Promise<ActionInput> {
  if (found.inputs === 0) return { kind: 'none' }
  const type = found.input ?? ''
  if (found.inputs === 1 && ['string', 'number', 'boolean'].includes(type) && found.inputName !== null) {
    return { kind: 'value', name: found.inputName, type: type as 'string' | 'number' | 'boolean' }
  }
  const text = await Bun.file(contractFile).text().catch(() => '')
  if (found.inputs === 1 && /^[A-Z]\w*$/.test(type) && new RegExp(`export const ${type}\\b`).test(text)) {
    return { kind: 'schema', name: type, file: basename(contractFile, '.ts') }
  }
  const taken = found.inputs === 1 ? `a ${type || 'value with no type'}` : `${found.inputs} inputs`
  throw new CommandError(`${called} takes ${taken}, which an action cannot send as it is: give it an input whose schema its module's contract exports, or write the action by hand`)
}

const USAGE = 'newt add action takes the context, the page, the folder of what sends it and the action, and the use case it calls, as in newt add action ws/invoices/mark-paid --calls invoice.markPaid'

export const ADD_ACTION = defineCommand({
  name: 'add action',
  summary: 'Adds an action to a page, beside what sends it: its POST, which calls one use case of a module',
  args: '<context>/<page>/…/<action> --calls <module>.<useCase>',
  options: {
    calls: { type: 'string', value: 'module.useCase', description: 'The use case it calls, of a module of the context' },
    path: { type: 'string', value: 'path', description: 'Its POST, under its page\'s path, / for the page\'s own: /<action> by default' },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, ...rest] = args
    if (rest.length > 0) throw new CommandError(USAGE)
    const [module, useCase, ...more] = options.calls?.split('.') ?? []
    if (module === undefined || useCase === undefined || more.length > 0) {
      throw new CommandError(`newt add action needs --calls <module>.<useCase>, the one use case it calls: ${USAGE}`)
    }
    const place = await findPages(given, cwd, options.backend, USAGE)
    const { page, routesFile } = await pieceOfPage(place, cwd, given!, USAGE)
    const { contextFolder, pages, segments, modules } = place
    if (!modules.includes(module)) throw new CommandError(`The context has no module ${module}: ${modules.join(', ') || 'it has none'}`)
    const action = pieceNames(segments.at(-1)!, 'an action')
    const route = pagePiece(options.path, action.folder)
    const names = moduleNames(module)
    const moduleType = `${names.type}_Module`
    const moduleFile = `${module}.module`
    const code = await Bun.file(join(cwd, contextFolder, 'modules', module, `${moduleFile}.ts`)).text()
    const found = useCaseOf(code, moduleType, useCase)
    if (found === null) throw new CommandError(`${moduleType} has no use case ${useCase}: add it with newt add use-case`)
    const input = await inputOf(found, join(cwd, contextFolder, 'modules', module, `${module}.contract.ts`), `${moduleType}.${useCase}`)
    const beside = segments.slice(0, -1)
    return {
      changes: [
        { action: 'create', path: join(pages, ...beside, `${action.folder}.action.ts`), content: actionTs(action, beside.length, { module, moduleType, moduleFile, useCase, input }) },
        {
          action: 'insert-lines',
          path: routesFile,
          anchor: pageRoutesHead(pieceNames(page, 'a page')),
          position: 'after',
          lines: [`  page.post('${route}', ${action.type}Action)`],
          imports: [`import { ${action.type}Action } from './${[...beside.slice(1), `${action.folder}.action`].join('/')}'`],
        },
      ],
      nextSteps: [
        `send it from a form, newt add form ${given!.split('/').slice(0, -1).join('/')}/<form> --action ${action.folder}, or a button, on('click', post(${action.type}Action, { input: { … } }))`,
        `its path's params, as :id in its page's, reach its input by their names: its schema takes them`,
        `test it with pagesTester's action(${action.type}Action, { … }): its errors by field, and what it repainted`,
      ],
    }
  },
})
