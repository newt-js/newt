import { join }          from 'node:path'
// --------------------------------------------------------
import { moduleNames }   from '../../names/module-names/module-names'
import { pieceNames }    from '../../names/piece-names/piece-names'
import { findPages }     from '../../project/find-pages/find-pages'
import { useCaseOf }     from '../../project/use-case-of/use-case-of'
import { actionTs }      from '../../templates/pages/pages-tsx'
import { defineCommand } from '../command'
import { CommandError }  from '../command-error/command-error'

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
    const { contextFolder, pages, inside, depth, modules } = await findPages(given, cwd, options.backend, USAGE)
    if (!modules.includes(module)) throw new CommandError(`The context has no module ${module}: ${modules.join(', ') || 'it has none'}`)
    const action = pieceNames(name, 'an action')
    const names = moduleNames(module)
    const moduleType = `${names.type}_Module`
    const moduleFile = `${module}.module`
    const code = await Bun.file(join(cwd, contextFolder, 'modules', module, `${moduleFile}.ts`)).text()
    const found = useCaseOf(code, moduleType, useCase)
    if (found === null) throw new CommandError(`${moduleType} has no use case ${useCase}: add it with newt add use-case`)
    // Its input's schema, `ContactCreateSchema` for `ContactCreateDTO`, when the module's schema file gives it.
    const schemaName = found.input?.endsWith('DTO') ? `${found.input.slice(0, -'DTO'.length)}Schema` : null
    const schemaText = await Bun.file(join(cwd, contextFolder, 'modules', module, `${module}.schema.ts`)).text().catch(() => '')
    const schema = schemaName !== null && new RegExp(`export const ${schemaName}\\b`).test(schemaText) ? { name: schemaName, file: `${module}.schema` } : null
    return {
      changes: [{ action: 'create', path: join(pages, inside, `${action.folder}.action.ts`), content: actionTs(action, depth, { module, moduleType, moduleFile, useCase, schema }) }],
      nextSteps: [
        ...schema ? [] : [`its schema: the input of ${moduleType}.${useCase}, as its form or its button sends it`],
        `send it from a form, <Form action={${action.camel}} initial={{ … }}>, or a button, on('click', post(${action.camel}, { input: { … } }))`,
        `test it with pagesTester's action(${action.camel}, { … }): its errors by field, and what it repainted`,
      ],
    }
  },
})
