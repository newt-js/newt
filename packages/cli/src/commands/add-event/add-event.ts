import { join }          from 'node:path'
// --------------------------------------------------------
import { pieceNames }    from '../../names/piece-names/piece-names'
import { findModule }    from '../../project/find-module/find-module'
import { eventTs }       from '../../templates/pieces/event-ts'
import { defineCommand } from '../command'
import { CommandError }  from '../command-error/command-error'

const USAGE = 'newt add event takes the module and the event, as in newt add event sales/order shipped'

/** What a module's own classes and types are called after it: Order_Module, Order_Repository, Order_Deps. */
const MODULE_TYPES = ['Module', 'Repository', 'Deps']

export const ADD_EVENT = defineCommand({
  name: 'add event',
  summary: 'Adds an event to a module, in its events/ folder',
  args: '<context>/<module> <event>',
  options: {
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, name, ...rest] = args
    if (name === undefined || rest.length > 0) throw new CommandError(USAGE)
    const { folder, module } = await findModule(given, cwd, options.backend, USAGE)
    const event = pieceNames(name, 'an event')
    if (MODULE_TYPES.includes(event.type)) {
      throw new CommandError(`'${name}' cannot name an event: ${module.type}_${event.type} is the module's own; name it by what happened, as in shipped`)
    }
    if (event.folder.startsWith(`${module.folder}-`)) {
      const plain = event.folder.slice(module.folder.length + 1)
      throw new CommandError(`'${name}' repeats the module: name it ${plain}, and it becomes ${module.type}_${pieceNames(plain, 'an event').type} in events/${module.folder}-${plain}.ts`)
    }
    const fields = Bun.file(join(cwd, folder, `${module.folder}.fields.ts`))
    const hasFields = await fields.exists() && (await fields.text()).includes(`export const ${module.type}Fields `)
    const type = `${module.type}_${event.type}`
    return {
      changes: [
        { action: 'create', path: join(folder, 'events', `${module.folder}-${event.folder}.ts`), content: eventTs(module, event, hasFields) },
        // Other modules subscribe to it through the module's events.
        { action: 'add-object-property', path: join(folder, `${module.folder}.module.ts`), field: 'events', key: event.camel, value: `new DomainEventEmitter(this.bus, ${type})`, imports: ["import { DomainEventEmitter } from '@newt-js/core'", `import { ${type} } from './events/${module.folder}-${event.folder}'`] },
      ],
      nextSteps: [`emit it from a method of the entity: this.trackEvent(new ${type}(this.data))`],
    }
  },
})
