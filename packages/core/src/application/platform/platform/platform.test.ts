import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
// --------------------------------------------------------
import { noObservability }    from '../../../domain/observability/no-observability/no-observability'
import type { Observability } from '../../../domain/observability/observability'
import { MemoryCluster }      from '../../cluster/memory-cluster/memory-cluster'
import { ConsoleLogger }      from '../log/log'
import type { LogLine }       from '../log/log'
import { platformScope }      from '../platform-scope/platform-scope'
import { Platform }           from './platform'
import { observedBy }         from './platform'

describe('Platform', () => {
  test('logs to the console and observes nothing, unless told', () => {
    const platform = new Platform()

    expect(platform.logger).toBeInstanceOf(ConsoleLogger)
    expect(platform.observability).toBe(noObservability)
  })

  test('keeps its shared state in an in-memory cluster, unless told', () => {
    const cluster = new MemoryCluster()

    expect(new Platform().cluster).toBeInstanceOf(MemoryCluster)
    expect(new Platform({ cluster }).cluster).toBe(cluster)
  })

  test('takes another logger and observability, from the start or later', () => {
    const logger = { write: () => {} }
    const observability = { ...noObservability }
    const platform = new Platform({ cluster: new MemoryCluster(), logger })
    platform.useObservability(observability)

    expect([platform.logger, platform.observability]).toEqual([logger, observability])
  })
})

describe('observedBy', () => {
  test('runs each use case in its platform, observed by its observability', async () => {
    const calls: string[] = []
    const observability: Observability = { useCase: (call, run) => (calls.push(call.name), run({ retrying: () => {} })), warn: () => {} }
    const platform = new Platform({ cluster: new MemoryCluster(), observability })

    const seen = await observedBy(platform).useCase({ name: 'order.place', module: 'order', context: 'shop' }, async () => platformScope.get())

    expect(seen).toBe(platform)
    expect(calls).toEqual(['order.place'])
  })

  test('says a warning in its platform\'s log, and to its observability', () => {
    const lines: LogLine[] = []
    const warned: string[] = []
    const platform = new Platform({ cluster: new MemoryCluster(), logger: { write: line => void lines.push(line) }, observability: { useCase: (_, run) => run({ retrying: () => {} }), warn: message => void warned.push(message) } })

    observedBy(platform).warn('[write rule] odd', { useCase: 'order.place' })

    expect(lines.map(line => [line.level, line.message, line.fields])).toEqual([['warn', '[write rule] odd', { useCase: 'order.place' }]])
    expect(warned).toEqual(['[write rule] odd'])
  })
})
