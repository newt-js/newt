import type { ModuleNames } from '../../names/names'
import type { PieceNames }  from '../../names/names'

export type WorkerOn = {
  from: string
  parts: string[]
  eventClass: string
  eventFrom: string
}

const pascal = (kebab: string) => kebab.split('-').map(word => word[0]!.toUpperCase() + word.slice(1)).join('')

export const workerFile = (module: ModuleNames, useCase: PieceNames, on: WorkerOn, event: PieceNames) =>
  [module.folder, useCase.folder, 'on', ...on.parts, event.folder].join('.')

export const workerClass = (module: ModuleNames, useCase: PieceNames, on: WorkerOn, event: PieceNames) =>
  workerFile(module, useCase, on, event).split('.').map(pascal).join('_')

export function workerField(className: string): string {
  const name = className.split('_').slice(1).join('')
  return name[0]!.toLowerCase() + name.slice(1)
}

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
