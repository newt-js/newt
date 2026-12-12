import type { ModuleNames } from '../../names/module-names/module-names'
import type { PieceNames }  from '../../names/piece-names/piece-names'

/** What a worker runs on, as its file and its class tell it: the module of the event, and its context when another's. */
export type WorkerOn = {
  /** What the worker reads the event from: `deps.customer`, `deps.auth.user`. */
  from: string
  /** The kebab parts after `.on.`, before the event: `['customer']`, `['auth', 'user']`. */
  parts: string[]
  /** The event's class, `Customer_Created`, and where a worker imports its type from. */
  eventClass: string
  eventFrom: string
}

const pascal = (kebab: string) => kebab.split('-').map(word => word[0]!.toUpperCase() + word.slice(1)).join('')

/** `order.purge.on.customer.created`: the file of a worker of `module`, without `.ts`. */
export const workerFile = (module: ModuleNames, useCase: PieceNames, on: WorkerOn, event: PieceNames) =>
  [module.folder, useCase.folder, 'on', ...on.parts, event.folder].join('.')

/** `Order_Purge_On_Customer_Created`: its file's parts in PascalCase. */
export const workerClass = (module: ModuleNames, useCase: PieceNames, on: WorkerOn, event: PieceNames) =>
  workerFile(module, useCase, on, event).split('.').map(pascal).join('_')

/** The field its module holds it in: its class without the module, `purgeOnCustomerCreated`. */
export function workerField(className: string): string {
  const name = className.split('_').slice(1).join('')
  return name[0]!.toLowerCase() + name.slice(1)
}

/**
 * workers/<file>.ts: what `module` runs on `event`. `input` is what its use case is given of the event's payload
 * (`created.id.value`, `{ customerId: created.id.value }`), or null when it takes nothing.
 */
export function workerTs(module: ModuleNames, useCase: PieceNames, on: WorkerOn, event: PieceNames, input: string | null): string {
  const { type, folder, plural } = module
  const payload = input === null ? '' : `, ${event.camel}: ${on.eventClass}['data']`
  const eventImport = input === null ? '' : `import type { ${on.eventClass} } from '${on.eventFrom}'\n`
  return `import { Worker } from '@newt-js/core'
${eventImport}import type { ${type}_Deps } from '../${folder}.deps'
import type { ${type}_Module } from '../${folder}.module'

export class ${workerClass(module, useCase, on, event)} extends Worker<${type}_Module, ${type}_Deps> {

  event(deps: ${type}_Deps) {
    return ${on.from}.events.${event.camel}
  }

  run(${plural}: ${type}_Module${payload}) {
    return ${plural}.${useCase.camel}(${input ?? ''})
  }

}
`
}

/** A test that the use case ran on the event, made to happen by creating an entity of `creator`, the module's own by default. */
export function workerTest({ name, plural }: ModuleNames, useCase: PieceNames, event: PieceNames, emitter = name, creator = plural): string {
  const queue = `${name}.${useCase.camel}_on_${emitter}.${event.camel}`
  return `test('${useCase.camel} runs on ${emitter}.${event.camel}', async () => {
  await ${creator}.create({ name: 'First' })
  await context.settle()

  const queue = '${queue}'
  const queued = await context.base.database.outbox.list()
  const ran = queued.find(each => each.queue === queue)
  expect(ran?.status).toBe('done')
})`
}
