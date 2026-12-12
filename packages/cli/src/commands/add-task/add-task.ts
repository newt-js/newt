import { join }             from 'node:path'
// --------------------------------------------------------
import { useCaseNames }     from '../../names/use-case-names/use-case-names'
import { cronOf }           from '../../options/cron-of/cron-of'
import { classMembers }     from '../../project/class-members/class-members'
import { findModule }       from '../../project/find-module/find-module'
import { useCaseOf }        from '../../project/use-case-of/use-case-of'
import { scheduleTest }     from '../../templates/pieces/task-ts'
import { scheduledUseCase } from '../../templates/pieces/task-ts'
import { taskClass }        from '../../templates/pieces/task-ts'
import { taskFile }         from '../../templates/pieces/task-ts'
import { taskTs }           from '../../templates/pieces/task-ts'
import type { FileChange }  from '../command'
import { defineCommand }    from '../command'
import { CommandError }     from '../command-error/command-error'

const USAGE = 'newt add task takes the module, the use case it runs and --cron, as in newt add task sales/order purge-expired --cron "0 3 * * *"'

export const ADD_TASK = defineCommand({
  name: 'add task',
  summary: 'Runs a use case of a module on a cron: the use case and a task of its tasks/ folder',
  args: '<context>/<module> <use-case>',
  options: {
    cron: { type: 'string', value: 'cron', description: 'When it runs, in five fields and in UTC: "0 3 * * *" is every day at 3:00 UTC' },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, name, ...rest] = args
    if (name === undefined || options.cron === undefined || rest.length > 0) throw new CommandError(USAGE)
    const cron = cronOf(options.cron)
    const { folder, module, context } = await findModule(given, cwd, options.backend, USAGE)
    const useCase = useCaseNames(name)
    const file = (suffix: string) => join(folder, `${module.folder}${suffix}`)
    const code = await Bun.file(join(cwd, file('.module.ts'))).text().catch(() => '')
    const existing = useCaseOf(code, `${module.type}_Module`, useCase.camel)
    if (!existing && classMembers(code, `${module.type}_Module`).includes(useCase.camel)) {
      throw new CommandError(`${module.type}_Module has ${useCase.camel} already, and it is not a use case: name the use case by what it does`)
    }
    if ((existing?.inputs ?? 0) > 0) {
      throw new CommandError(`${useCase.camel} takes an input, and a task gives none: name a use case of its own`)
    }
    const taskName = taskFile(module, useCase)
    const task = join(folder, 'tasks', `${taskName}.ts`)
    const scheduled = /readonly cron = (['"])(.*?)\1/.exec(await Bun.file(join(cwd, task)).text().catch(() => ''))
    if (scheduled && scheduled[2] !== cron) {
      throw new CommandError(`${useCase.camel} runs at '${scheduled[2]}' already: change that cron in tasks/${taskName}.ts, or add a task of its own`)
    }
    const className = taskClass(module, useCase)
    const changes: FileChange[] = [
      { action: 'add-class-member', path: file('.module.ts'), className: `${module.type}_Module`, name: useCase.camel, member: scheduledUseCase(useCase), imports: [] },
      { action: 'create', path: task, content: taskTs(module, useCase, cron) },
      { action: 'insert-lines', path: file('.module.ts'), anchor: '  readonly events', position: 'before', lines: [`  readonly ${useCase.camel}Task = new ${className}()`], imports: [`import { ${className} } from './tasks/${taskName}'`] },
      { action: 'append-block', path: file('.module.test.ts'), block: scheduleTest(module, useCase, cron, context.folder), imports: ["import { describeApplication } from '@newt-js/core/application'"] },
    ]
    return { changes, nextSteps: [`write what ${useCase.camel} does, in ${module.folder}.module.ts`, `bun test ${folder}`] }
  },
})
