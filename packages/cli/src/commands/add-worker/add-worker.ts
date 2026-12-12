import { join }             from 'node:path'
// --------------------------------------------------------
import { contextNames }     from '../../names/context-names/context-names'
import { moduleNames }      from '../../names/module-names/module-names'
import { pieceNames }       from '../../names/piece-names/piece-names'
import { useCaseNames }     from '../../names/use-case-names/use-case-names'
import type { FoundModule } from '../../project/find-module/find-module'
import { findModule }       from '../../project/find-module/find-module'
import { useCaseOf }        from '../../project/use-case-of/use-case-of'
import type { WorkerOn }    from '../../templates/pieces/worker-ts'
import { workerClass }      from '../../templates/pieces/worker-ts'
import { workerField }      from '../../templates/pieces/worker-ts'
import { workerFile }       from '../../templates/pieces/worker-ts'
import { workerTest }       from '../../templates/pieces/worker-ts'
import { workerTs }         from '../../templates/pieces/worker-ts'
import type { FileChange }  from '../command'
import { defineCommand }    from '../command'
import { CommandError }     from '../command-error/command-error'

const USAGE = 'newt add worker takes the module, its use case and --on the event of another module, as in newt add worker sales/order mark-paid --on customer/created for one of its context, or --on auth/user/created for one of a module another context publishes'

/** Why a module never runs on its own events, and what it does instead. */
const OWN = (module: string) => `${module}'s own events are for other modules, and ${module} never runs on them: what a save of ${module} should also do, `
  + 'it defers in that save as a flow, persist(entity, { defer: [this.flow(this.<flow>, input)] }), with a private @Flow() method whose steps call use cases'

/** Where the event comes from: a module it is given. */
type Emitter = {
  /** What emits the event, as the worker reads it: `deps.customer`, `deps.auth.user`. */
  from: string
  /** The kebab parts of its worker's file after `.on.`, before the event: `['customer']`, `['auth', 'user']`. */
  parts: string[]
  /** Where a worker imports the event's type from: the emitter's index.ts. */
  index: string
  /** The emitting module's name, as its queue tells it: `customer`. */
  name: string
  /** Its folder, from `cwd`, and its own folder's name, to find the event's file. */
  folder: string
  module: string
  /** How the module's test reaches it, to make it emit `created`; `null` when the test cannot. */
  creator: string | null
}

/** The fields a use case's input schema picks from the entity's: `Note<UseCase>Schema = NoteSchema.pick({ workspaceId: true })`. */
function pickedFields(schema: string, name: string): string[] {
  const picked = new RegExp(`\\b${name}\\s*=\\s*\\w+\\.pick\\(\\{([^}]*)\\}`).exec(schema)?.[1] ?? ''
  return [...picked.matchAll(/(\w+)\s*:/g)].map(each => each[1]!)
}

/** That the module's <m>.deps.ts gives it `key`. */
async function isGiven(found: FoundModule, key: string, cwd: string): Promise<boolean> {
  const deps = await Bun.file(join(cwd, found.folder, `${found.module.folder}.deps.ts`)).text().catch(() => '')
  return new RegExp(`^\\s*${key}\\s*:`, 'm').test(deps)
}

/** An event of another module of its context: `--on customer/created`. */
async function siblingEmitter(found: FoundModule, moduleFolder: string, given: string, cwd: string): Promise<Emitter> {
  const { context, modules, module } = found
  if (!modules.includes(moduleFolder)) {
    throw new CommandError(`${context.folder} has no module ${moduleFolder}: --on takes a module of its context and the event, as in --on customer/created`)
  }
  if (moduleFolder === module.folder) {
    throw new CommandError(OWN(module.folder))
  }
  const emitter = moduleNames(moduleFolder)
  if (!await isGiven(found, emitter.module, cwd)) {
    throw new CommandError(`${module.folder} does not use ${moduleFolder}: let it with newt add deps ${given} ${moduleFolder}`)
  }
  return {
    from: `deps.${emitter.module}`,
    parts: [moduleFolder],
    index: `../../${moduleFolder}`,
    name: emitter.name,
    folder: join(found.contextFolder, 'modules', moduleFolder),
    module: moduleFolder,
    creator: `composed['${emitter.module}']`,
  }
}

/** An event of a module another context publishes: `--on auth/user/created`. */
async function publishedEmitter(found: FoundModule, contextFolder: string, moduleFolder: string, given: string, cwd: string): Promise<Emitter> {
  const other = contextNames(contextFolder)
  const emitter = moduleNames(moduleFolder)
  if (!await isGiven(found, other.camel, cwd)) {
    throw new CommandError(`${found.module.folder} does not use ${contextFolder}: let it with newt add deps ${given} ${contextFolder}`)
  }
  const otherFolder = join(found.contextFolder, '..', contextFolder)
  const otherClass = await Bun.file(join(cwd, otherFolder, `${contextFolder}.context.ts`)).text().catch(() => '')
  if (!new RegExp(`public readonly ${emitter.module}\\s*:`).test(otherClass)) {
    throw new CommandError(`${contextFolder} does not publish ${moduleFolder}: publish it with newt publish ${contextFolder}/${moduleFolder}`)
  }
  return {
    from: `deps.${other.camel}.${emitter.module}`,
    parts: [contextFolder, moduleFolder],
    index: `../../../../${contextFolder}/modules/${moduleFolder}`,
    name: emitter.name,
    folder: join(otherFolder, 'modules', moduleFolder),
    module: moduleFolder,
    creator: null,
  }
}

export const ADD_WORKER = defineCommand({
  name: 'add worker',
  summary: 'Runs a use case of a module on an event of a module it uses: a worker of its workers/ folder',
  args: '<context>/<module> <use-case>',
  options: {
    on: { type: 'string', value: 'event', description: 'The event it runs on: of a module of its context it uses, customer/created, or of a module another context publishes, auth/user/created' },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, name, ...rest] = args
    if (name === undefined || options.on === undefined || rest.length > 0) throw new CommandError(USAGE)
    const found = await findModule(given, cwd, options.backend, USAGE)
    const { folder, module } = found
    const useCase = useCaseNames(name)
    const on = options.on.split('/')
    if (on.length > 3) throw new CommandError(USAGE)
    const event = pieceNames(on.at(-1)!, 'an event')
    const file = (suffix: string) => join(folder, `${module.folder}${suffix}`)
    const code = await Bun.file(join(cwd, file('.module.ts'))).text().catch(() => '')
    const useCaseFound = useCaseOf(code, `${module.type}_Module`, useCase.camel)
    if (!useCaseFound) {
      throw new CommandError(`${module.type}_Module has no use case ${useCase.camel}: add it with newt add use-case ${given} ${name}`)
    }
    if (on.length === 1) {
      throw new CommandError(OWN(module.folder))
    }
    const emitter = on.length === 2 ? await siblingEmitter(found, on[0]!, given!, cwd) : await publishedEmitter(found, on[0]!, on[1]!, given!, cwd)
    if (!await Bun.file(join(cwd, emitter.folder, 'events', `${emitter.module}-${event.folder}.ts`)).exists()) {
      throw new CommandError(`${emitter.module} has no event ${event.folder}`)
    }
    const takesInput = useCaseFound.inputs > 0
    const schema = await Bun.file(join(cwd, file('.schema.ts'))).text().catch(() => '')
    const emitterId = `${moduleNames(emitter.module).module}Id`
    const byEmitter = pickedFields(schema, `${module.type}${useCase.type}Schema`).includes(emitterId)
    const id = `${event.camel}.id.value`
    const input = !takesInput ? null : useCaseFound.input === 'string' ? id : `{ ${byEmitter ? emitterId : 'id'}: ${id} }`
    const eventClass = `${moduleNames(emitter.module).type}_${event.type}`
    const worker: WorkerOn = { from: emitter.from, parts: emitter.parts, eventClass, eventFrom: emitter.index }
    const workerName = workerFile(module, useCase, worker, event)
    const className = workerClass(module, useCase, worker, event)
    const creator = emitter.creator
    const tested = event.folder === 'created' && creator !== null && !takesInput
    const exists = await Bun.file(join(cwd, folder, 'workers', `${name}.ts`)).exists()
    const changes: FileChange[] = [
      { action: 'create', path: join(folder, 'workers', `${workerName}.ts`), content: workerTs(module, useCase, worker, event, input) },
      ...takesInput ? [{ action: 'ensure-lines' as const, path: join(emitter.folder, 'index.ts'), lines: [`export type { ${eventClass} } from './events/${emitter.module}-${event.folder}'`] }] : [],
      { action: 'insert-lines', path: file('.module.ts'), anchor: '  readonly events', position: 'before', lines: [`  readonly ${workerField(className)} = new ${className}()`], imports: [`import { ${className} } from './workers/${workerName}'`] },
      ...tested ? [{ action: 'append-block' as const, path: file('.module.test.ts'), block: workerTest(module, useCase, event, emitter.name, creator!), imports: [] }] : [],
    ]
    const warnings = exists ? [] : [
      ...tested ? [] : [`newt cannot tell how to make ${event.folder} happen for ${useCase.camel}, so it wrote no test of ${useCase.camel} on it: write one in ${module.folder}.module.test.ts`],
      ...takesInput && !byEmitter ? [`${useCase.camel} is given the id of ${emitter.name}'s entity as its id: change what it takes from ${event.camel}, in workers/${workerName}.ts, as { ${emitterId}: ${event.camel}.id.value } when ${module.type}${useCase.type}Schema picks ${emitterId}`] : [],
    ]
    const nextSteps = [`bun test ${folder}`]
    return { changes, warnings, nextSteps }
  },
})
