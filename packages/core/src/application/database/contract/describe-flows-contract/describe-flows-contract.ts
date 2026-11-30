import { afterEach }            from 'bun:test'
import { beforeEach }           from 'bun:test'
import { describe }             from 'bun:test'
import { expect }               from 'bun:test'
import { test }                 from 'bun:test'
import { z }                    from 'zod'
// --------------------------------------------------------
import type { EntityInput }     from '../../../../domain/entity/entity-input'
import { Entity }               from '../../../../domain/entity/entity/entity'
import { Flow }                 from '../../../../domain/flow/flow/flow'
import type { Step }            from '../../../../domain/flow/step'
import { Module }               from '../../../../domain/module/module/module'
import type { NewRow }          from '../../../../domain/repository/records/new-row'
import { Repository }           from '../../../../domain/repository/repository/repository'
import { defineScope }          from '../../../../domain/scope/define-scope'
import { UseCase }              from '../../../../domain/use-case/use-case/use-case'
import { MemoryCluster }        from '../../../cluster/memory-cluster/memory-cluster'
import { ContextBase }          from '../../../context/context-base/context-base'
import type { CapturedLines }   from '../../../platform/capture-lines/capture-lines'
import { captureLines }         from '../../../platform/capture-lines/capture-lines'
import { Platform }             from '../../../platform/platform/platform'
import { TestClock }            from '../../../testing/test-clock/test-clock'
import type { Database }        from '../../database'
import type { FlowRow }         from '../../flows/flow-row'
import type { DatabaseFixture } from '../database-fixture'

const shelfScope = defineScope<string>('flows-contract-shelf')

const ThingSchema = z.object({
  id: z.string(),
  name: z.string(),
  size: z.number(),
  tag: z.string().nullable(),
  createdAt: z.string().default(''),
  updatedAt: z.string().default(''),
})
type ThingRow = { id: string, version: number, name: string, size: number, tag: string | null }

class Thing extends Entity<typeof ThingSchema> {
  static of(name: string, size: number, tag: string | null) {
    return new Thing(ThingSchema, { name, size, tag } as EntityInput<z.infer<typeof ThingSchema>>, true)
  }
  static fromRow(row: ThingRow) {
    return new Thing(ThingSchema, row, false)
  }
}

class Things extends Repository<Thing, ThingRow> {
  protected toEntity(row: ThingRow) {
    return Thing.fromRow(row)
  }
  protected override toRow(thing: Thing): NewRow<ThingRow> {
    const { id, name, size, tag } = thing.toDTO()
    return { id, name, size, tag }
  }
}

class Tally extends Module {
  constructor(base: ContextBase, private readonly things: Things) {
    super('tally', base.useCaseRunner)
  }
  @UseCase()
  async record(name: string, count: number, shelf: string | null) {
    await this.things.persist(Thing.of(`${name}@${shelf ?? 'none'}`, count, 'tally'))
  }
}

class Shelf extends Module {
  counts = 0
  failures = 0
  held: Promise<void> = Promise.resolve()
  constructor(base: ContextBase, private readonly things: Things, private readonly tally: Tally) {
    super('shelf', base.useCaseRunner)
  }
  @UseCase()
  async put(name: string, options: { key?: string, also?: boolean, then?: () => void } = {}) {
    const defer = [this.flow(this.total, { name }, { key: options.key })]
    await this.things.persist(Thing.of(name, 1, null), { defer: options.also ? [...defer, this.flow(this.mark, { name })] : defer })
    options.then?.()
  }
  @Flow()
  async total(step: Step, { name }: { name: string }) {
    await this.held
    const count = await step('count', async () => {
      this.counts++
      return this.things.count({ tag: null })
    })
    await step('tell', async () => {
      if (this.failures-- > 0) {
        throw new Error('the tally is away')
      }
      await this.tally.record(name, count, shelfScope.get() ?? null)
    })
  }
  @Flow()
  async mark(step: Step, { name }: { name: string }) {
    await step('mark', () => this.tally.record(`mark:${name}`, 0, null))
  }
}

export function describeFlowsContract(name: string, fixture: DatabaseFixture): void {
  describe(`${name} keeps the flows a save defers`, () => {
    let database: Database
    let clock: TestClock
    let base: ContextBase
    let shelf: Shelf
    let logs: CapturedLines

    beforeEach(async () => {
      database = await fixture.open()
      clock = new TestClock('2026-01-01T00:00:00.000Z')
      const platform = new Platform({ cluster: new MemoryCluster() })
      logs = captureLines(platform)
      base = new ContextBase({ name: 'shop', platform, database, clock, worker: { backoffMs: 1, maxBackoffMs: 1 } })
      const things = new Things(base, database.records<ThingRow>('things'), { scope: 'none' })
      shelf = new Shelf(base, things, new Tally(base, things))
    })

    afterEach(async () => {
      await base.worker.stop()
      logs.restore()
      await fixture.close?.(database)
    })

    const flows = () => database.records<FlowRow>('newt_flow').find({}, { orderBy: [{ field: 'id' }] })
    const tallies = async () => (await database.records<ThingRow>('things').find({ tag: 'tally' }, { orderBy: [{ field: 'name' }] })).map(each => `${each.name}=${each.size}`)
    const settle = async () => {
      for (let round = 0; round < 8; round++) {
        await base.worker.idle()
        clock.advance(10)
      }
      await base.worker.idle()
    }

    test('keeps the flow and its job with what it saves, and runs nothing until it commits', async () => {
      await shelf.put('pear')

      expect(await flows()).toEqual([expect.objectContaining({ name: 'shelf.total', key: null, state: 'pending', input: { name: 'pear' }, steps: {} })])
      expect(await database.outbox.list()).toEqual([expect.objectContaining({ queue: 'shelf.total', status: 'pending' })])
      expect(shelf.counts).toBe(0)
    })

    test('keeps no flow of a save rolled back', async () => {
      await database.run(async () => {
        await shelf.put('pear')
        throw new Error('a later step failed')
      }).catch(() => {})

      expect(await flows()).toEqual([])
      expect(await database.outbox.list()).toEqual([])
    })

    test('runs each step once as a use case of its own, and keeps what it gave', async () => {
      await shelf.put('pear')
      await settle()

      expect(await tallies()).toEqual(['pear@none=1'])
      expect(await flows()).toEqual([expect.objectContaining({ state: 'done', steps: { count: { value: 1 }, tell: {} } })])
    })

    test('runs the flows of one save each apart: one failing leaves the others be', async () => {
      shelf.failures = 99

      await shelf.put('pear', { also: true })
      await settle()

      expect(await tallies()).toEqual(['mark:pear@none=0'])
      expect((await flows()).map(each => [each.name, each.state])).toEqual([['shelf.total', 'failed'], ['shelf.mark', 'done']])
    })

    test('resumes from the first step that did not end: those before give back what they gave', async () => {
      shelf.failures = 1

      await shelf.put('pear')
      await settle()

      expect(shelf.counts).toBe(1)
      expect(await tallies()).toEqual(['pear@none=1'])
      expect(await flows()).toEqual([expect.objectContaining({ state: 'done' })])
    })

    test('runs in the scopes it was deferred in', async () => {
      await shelfScope.run('north', () => shelf.put('pear'))
      await settle()

      expect(await tallies()).toEqual(['pear@north=1'])
    })

    test('takes in, on a key, a flow that would wait behind another waiting already', async () => {
      await shelf.put('pear', { key: 'shelf:1' })
      await shelf.put('apple', { key: 'shelf:1' })
      await shelf.put('plum', { key: 'shelf:2' })
      await settle()

      expect(await tallies()).toEqual(['pear@none=3', 'plum@none=3'])
    })

    test('keeps, on a key, one flow of saves made at once', async () => {
      await Promise.all(['pear', 'apple', 'plum', 'fig', 'kiwi', 'lime'].map(each => shelf.put(each, { key: 'shelf:1' })))

      expect((await flows()).map(each => each.state)).toEqual(['pending'])
      expect(await database.outbox.list()).toHaveLength(1)
    })

    test('keeps, on a key, one waiting for the one at work, and runs it once that one ends', async () => {
      let release = () => {}
      shelf.held = new Promise(resolve => {
        release = resolve
      })
      await shelf.put('pear', { key: 'shelf:1' })
      const running = base.worker.idle()
      while ((await flows())[0]?.state !== 'running') {
        await Bun.sleep(1)
      }

      await shelf.put('apple', { key: 'shelf:1' })
      await shelf.put('plum', { key: 'shelf:1' })
      expect((await flows()).map(each => each.state)).toEqual(['running', 'pending'])
      expect(await database.outbox.list({ status: 'pending' })).toEqual([])

      release()
      await running
      await settle()

      expect(await tallies()).toEqual(['apple@none=3', 'pear@none=3'])
      expect((await flows()).map(each => each.state)).toEqual(['done', 'done'])
    })

    test('ends one failed when its job is given up on, and lets the one waiting on its key run', async () => {
      shelf.failures = 5
      await shelf.put('pear', { key: 'shelf:1' })
      await base.worker.idle()
      await shelf.put('apple', { key: 'shelf:1' })
      await settle()

      expect((await flows()).map(each => each.state)).toEqual(['failed', 'done'])
      expect(await tallies()).toEqual(['apple@none=2'])
    })
  })
}
