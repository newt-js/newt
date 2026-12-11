import { basename }         from 'node:path'
import { join }             from 'node:path'
// --------------------------------------------------------
import { moduleNames }      from '../../names/module-names/module-names'
import { pieceNames }       from '../../names/piece-names/piece-names'
import { findPages }        from '../../project/find-pages/find-pages'
import { needsPage }        from '../../project/find-pages/find-pages'
import type { UseCase }     from '../../project/use-case-of/use-case-of'
import { useCaseOf }        from '../../project/use-case-of/use-case-of'
import type { ActionInput } from '../../templates/pages/pages-tsx'
import { actionTs }         from '../../templates/pages/pages-tsx'
import { defineCommand }    from '../command'
import { CommandError }     from '../command-error/command-error'

/**
 * What an action sends its use case, from how the use case takes it: the schema of its DTO, `ContactCreateSchema` for
 * `ContactCreateDTO`, when the module's schema file gives it; nothing; or a string, a number or a boolean, by its name.
 * Anything else an action cannot send as it is: it says so.
 */
async function inputOf(found: UseCase, schemaFile: string, called: string): Promise<ActionInput> {
  if (found.inputs === 0) return { kind: 'none' }
  const type = found.input ?? ''
  if (found.inputs === 1 && ['string', 'number', 'boolean'].includes(type) && found.inputName !== null) {
    return { kind: 'value', name: found.inputName, type: type as 'string' | 'number' | 'boolean' }
  }
  const name = found.inputs === 1 && type.endsWith('DTO') ? `${type.slice(0, -'DTO'.length)}Schema` : null
  const text = await Bun.file(schemaFile).text().catch(() => '')
  if (name !== null && new RegExp(`export const ${name}\\b`).test(text)) return { kind: 'schema', name, file: basename(schemaFile, '.ts') }
  const taken = found.inputs === 1 ? `a ${type || 'value with no type'}` : `${found.inputs} inputs`
  throw new CommandError(`${called} takes ${taken}, which an action cannot send as it is: give it a DTO whose schema its module's schema file exports, or write the action by hand`)
}

const USAGE = 'newt add action takes the context and the page\'s path, the action, and the use case it calls, as in newt add action ws/invoices mark-paid --calls invoice.markPaid'

export const ADD_ACTION = defineCommand({
  name: 'add action',
  summary: 'Adds an action to a page: what its form or a button sends, which calls one use case of a module',
  args: '<context>/<path> <action> --calls <module>.<useCase>',
  options: {
    calls: { type: 'string', value: 'module.useCase', description: 'The use case it calls, of a module of the context' },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, name, ...rest] = args
    if (name === undefined || rest.length > 0) throw new CommandError(USAGE)
    const [module, useCase, ...more] = options.calls?.split('.') ?? []
    if (module === undefined || useCase === undefined || more.length > 0) {
      throw new CommandError(`newt add action needs --calls <module>.<useCase>, the one use case it calls: ${USAGE}`)
    }
    const place = await findPages(given, cwd, options.backend, USAGE)
    needsPage(place, given!)
    const { contextFolder, pages, inside, depth, modules } = place
    if (!modules.includes(module)) throw new CommandError(`The context has no module ${module}: ${modules.join(', ') || 'it has none'}`)
    const action = pieceNames(name, 'an action')
    const names = moduleNames(module)
    const moduleType = `${names.type}_Module`
    const moduleFile = `${module}.module`
    const code = await Bun.file(join(cwd, contextFolder, 'modules', module, `${moduleFile}.ts`)).text()
    const found = useCaseOf(code, moduleType, useCase)
    if (found === null) throw new CommandError(`${moduleType} has no use case ${useCase}: add it with newt add use-case`)
    const input = await inputOf(found, join(cwd, contextFolder, 'modules', module, `${module}.schema.ts`), `${moduleType}.${useCase}`)
    return {
      changes: [{ action: 'create', path: join(pages, inside, `${action.folder}.action.ts`), content: actionTs(action, depth, { module, moduleType, moduleFile, useCase, input }) }],
      nextSteps: [
        `send it from a form, <Form action={${action.camel}} initial={{ … }}>, or a button, on('click', post(${action.camel}, { input: { … } }))`,
        `test it with pagesTester's action(${action.camel}, { … }): its errors by field, and what it repainted`,
      ],
    }
  },
})
