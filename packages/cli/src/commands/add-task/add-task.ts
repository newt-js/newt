import { join }             from 'node:path'
// --------------------------------------------------------
import { useCaseNames }     from '../../names/names'
import { classMembers }     from '../../project/class-members/class-members'
import { findModule }       from '../../project/find-module/find-module'
import { useCaseOf }        from '../../project/use-case-of/use-case-of'
import { scheduleTest }     from '../../templates/pieces/task-ts'
import { scheduledUseCase } from '../../templates/pieces/task-ts'
import { taskClass }        from '../../templates/pieces/task-ts'
import { taskFile }         from '../../templates/pieces/task-ts'
import { taskTs }           from '../../templates/pieces/task-ts'
import { CommandError }     from '../command'
import type { FileChange }  from '../command'
import { defineCommand }    from '../command'

const FIELDS = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'day of the month', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12 },
  { name: 'day of the week', min: 0, max: 7 },
]

const PART = /^(\*|(\d+)(-(\d+))?)(\/(\d+))?$/

function fieldFits(field: string, min: number, max: number): boolean {
  return field.split(',').every(part => {
    const match = PART.exec(part)
    if (!match) return false
    const [, , from, , to, , step] = match
    const inRange = (value: string | undefined) => value === undefined || (Number(value) >= min && Number(value) <= max)
    return inRange(from) && inRange(to) && (step === undefined || Number(step) > 0) && (to === undefined || Number(from) <= Number(to))
  })
}

/** The cron given, when its five fields are ones a schedule takes: numbers, ranges, lists, steps or *. */
function cronOf(given: string): string {
  const fields = given.trim().split(/\s+/)
  const bad = fields.length === FIELDS.length ? FIELDS.find((field, at) => !fieldFits(fields[at]!, field.min, field.max)) : undefined
  if (fields.length !== FIELDS.length || bad) {
    const why = bad ? `its ${bad.name} is not one from ${bad.min} to ${bad.max}` : 'it has five fields'
    throw new CommandError(`'${given}' is not a cron: ${why}, as in "0 3 * * *", every day at 3:00 UTC`)
  }
  return fields.join(' ')
}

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
