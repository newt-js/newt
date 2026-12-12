import { join }          from 'node:path'
// --------------------------------------------------------
import { useCaseNames }  from '../../names/use-case-names/use-case-names'
import { classMembers }  from '../../project/class-members/class-members'
import { findModule }    from '../../project/find-module/find-module'
import { indexTypeLine } from '../../templates/module/files/index-ts'
import { useCaseInput }  from '../../templates/pieces/use-case-ts'
import { useCaseMember } from '../../templates/pieces/use-case-ts'
import { useCaseTest }   from '../../templates/pieces/use-case-ts'
import { defineCommand } from '../command'
import { CommandError }  from '../command-error/command-error'

const USAGE = 'newt add use-case takes the module and the use case, as in newt add use-case sales/order mark-paid'

const READS = ['find', 'get', 'paginate', 'search']

export const ADD_USE_CASE = defineCommand({
  name: 'add use-case',
  summary: 'Adds a use case to a module: the method, its input and its test',
  args: '<context>/<module> <use-case>',
  options: {
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, name, ...rest] = args
    if (name === undefined || rest.length > 0) throw new CommandError(USAGE)
    const { folder, module } = await findModule(given, cwd, options.backend, USAGE)
    const useCase = useCaseNames(name)
    if (READS.includes(useCase.camel)) {
      throw new CommandError(`${useCase.camel} is one of the reads newt's lint shapes (${READS.join(', ')}): name a use case by what it does`)
    }
    const file = (suffix: string) => join(folder, `${module.folder}${suffix}`)
    const code = await Bun.file(join(cwd, file('.module.ts'))).text().catch(() => '')
    const contract = (await Bun.file(join(cwd, file('.contract.ts'))).text().catch(() => '')).replaceAll('\r\n', '\n')
    const input = useCaseInput(module, useCase)
    const again = contract.includes(input)
    if (!again) {
      if (classMembers(code, `${module.type}_Module`).includes(useCase.camel)) {
        throw new CommandError(`${module.type}_Module has ${useCase.camel} already: name the use case by what else it does`)
      }
      if (new RegExp(`\\b${module.type}${useCase.type}Input\\b`).test(contract)) {
        throw new CommandError(`'${name}' cannot name a use case: ${module.folder}.contract.ts has ${module.type}${useCase.type}Input already; name it by what it does`)
      }
    }
    return {
      changes: [
        // The inputs go before the filter, in the order of the use cases.
        contract.includes(`export const ${module.type}Filter `)
          ? { action: 'insert-lines', path: file('.contract.ts'), anchor: `export const ${module.type}Filter`, position: 'before', lines: [...input.split('\n'), ''], imports: [] }
          : { action: 'append-block', path: file('.contract.ts'), block: input, imports: [] },
        {
          action: 'add-class-member',
          path: file('.module.ts'),
          className: `${module.type}_Module`,
          name: useCase.camel,
          member: useCaseMember(module, useCase),
          imports: [`import { ${module.type}${useCase.type}Input } from './${module.folder}.contract'`],
        },
        { action: 'append-block', path: file('.module.test.ts'), block: useCaseTest(module, useCase), imports: [] },
        // Who calls the use case writes its input: its index.ts offers its type.
        { action: 'ensure-lines', path: join(folder, 'index.ts'), lines: [indexTypeLine(`${module.type}${useCase.type}Input`, module.folder)] },
      ],
      nextSteps: [
        `change the ${module.words} by a method of its entity, in ${module.folder}.ts, and call it before persist in ${useCase.camel}`,
        `it reads one ${module.words} by its id: when it acts by another field (every ${module.words} of a parent), take that field in ${module.type}${useCase.type}Input, read them with find, persist them together, and fix its test`,
        `bun test ${folder}`,
      ],
    }
  },
})
