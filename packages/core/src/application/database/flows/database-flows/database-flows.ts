import type { Clock }    from '../../../../domain/clock/clock'
import type { Json }     from '../../../../domain/events/event/json'
import type { FlowCall } from '../../../../domain/flow/flow-call'
import type { FlowRun }  from '../../../../domain/flow/flow-run'
import type { Flows }    from '../../../../domain/flow/flows'
import type { Step }     from '../../../../domain/flow/step'
import type { Records }  from '../../../../domain/repository/records/records'
import { runInScopes }   from '../../../../domain/scope/run-in-scopes/run-in-scopes'
import { UseCaseRunner } from '../../../../domain/use-case/use-case-runner/use-case-runner'
import { uuidV7 }        from '../../../../domain/value-objects/uuid/uuid-v7/uuid-v7'
import { Worker }        from '../../../runtime/worker/worker/worker'
import type { Database } from '../../database'

/** A run of a flow: waiting, at work, or ended, with what each of its steps gave. */
export type FlowRow = {
  id: string
  version: number
  name: string
  key: string | null
  state: 'pending' | 'running' | 'done' | 'failed'
  input: Json
  scopes: Record<string, Json>
  steps: Record<string, { value?: Json }>
  createdAt: string
  updatedAt: string
}

type Served = { worker: Worker, runner: UseCaseRunner }

/**
 * The flows of a context, in newt's own table: a save keeps each one it defers, and the job that runs it, in its
 * transaction. Those of a key run one at a time, and wait one at most: a save that finds one waiting takes in the one it is.
 */
export class DatabaseFlows implements Flows {

  private readonly runs = new Map<string, FlowRun>()
  private served: Served | undefined
  private records: Records<FlowRow> | undefined

  constructor(
    private readonly database: Database,
    private readonly clock: Clock,
    private readonly context: string,
    private readonly told: () => void,
  ) {}

  /** Its flows run on the worker, each step as a use case of the runner. */
  serve(worker: Worker, runner: UseCaseRunner): void {
    this.served = { worker, runner }
    for (const name of this.runs.keys()) {
      this.onWorker(name)
    }
  }

  register(name: string, run: FlowRun): void {
    if (this.runs.has(name)) {
      throw new Error(`A flow named '${name}' is registered already`)
    }
    this.runs.set(name, run)
    if (this.served) {
      this.onWorker(name)
    }
  }

  guardsOf(calls: readonly FlowCall[]): string[] {
    return [...new Set(calls.flatMap(({ flow, key }) => key === null ? [] : [this.guardOf(flow, key)]))]
  }

  async defer(calls: readonly FlowCall[]): Promise<void> {
    const now = this.clock.now().toISOString()
    for (const { flow: name, input, key, scopes } of calls) {
      if (!this.runs.has(name)) {
        throw new Error(`No flow named '${name}' runs in ${this.context}: a save defers the flows of its own context`)
      }
      if (key !== null && await this.pendingOf(name, key)) {
        continue
      }
      const atWork = key !== null && await this.rows().count({ name, key, state: 'running' }) > 0
      const id = uuidV7()
      await this.rows().insert({ id, name, key, state: 'pending', input, scopes: { ...scopes }, steps: {}, createdAt: now, updatedAt: now })
      if (!atWork) {
        await this.enqueue(name, id)
      }
    }
  }

  async purge(before: string): Promise<void> {
    await this.rows().deleteMany({ state: { in: ['done', 'failed'] }, updatedAt: { lt: before } })
  }

  /** Runs one from its start: each step that gave already gives back what it gave, and it goes on from the first that did not. */
  async run(id: string, signal: AbortSignal): Promise<void> {
    const [flow] = await this.rows().find({ id }, { limit: 1 })
    if (!flow || flow.state === 'done' || flow.state === 'failed') {
      return
    }
    const run = this.runs.get(flow.name)!
    let version = flow.version
    if (flow.state === 'pending') {
      await this.database.run(() => this.rows().update(id, version, { state: 'running', updatedAt: this.clock.now().toISOString() }))
      version++
    }
    const steps = { ...flow.steps }
    const named = new Set<string>()
    const step = (async (name: string, fn: () => Promise<Json | void>) => {
      if (named.has(name)) {
        throw new Error(`${flow.name} has two steps named '${name}': each one has a name of its own`)
      }
      named.add(name)
      if (name in steps) {
        return steps[name]!.value
      }
      signal.throwIfAborted()
      const given = await this.runner().run(`${flow.name}.${name}`, () => this.database.run(async () => {
        const value = await fn()
        await this.rows().update(id, version, { steps: { ...steps, [name]: value === undefined ? {} : { value } }, updatedAt: this.clock.now().toISOString() })
        return value
      }))
      version++
      steps[name] = given === undefined ? {} : { value: given }
      return given
    }) as Step
    await runInScopes(flow.scopes, () => run(step, flow.input))
    await this.end({ ...flow, version }, 'done')
  }

  /** Ends one failed, its job given up on: the one waiting on its key, if any, runs after it all the same. */
  async fail(id: string): Promise<void> {
    const [flow] = await this.rows().find({ id }, { limit: 1 })
    if (flow && flow.state !== 'done' && flow.state !== 'failed') {
      await this.end(flow, 'failed')
    }
  }

  private async end(flow: FlowRow, state: 'done' | 'failed'): Promise<void> {
    await this.database.run(async () => {
      if (flow.key !== null) {
        await this.database.guard([this.guardOf(flow.name, flow.key)])
      }
      await this.rows().update(flow.id, flow.version, { state, updatedAt: this.clock.now().toISOString() })
      const next = flow.key === null ? undefined : await this.pendingOf(flow.name, flow.key)
      if (next) {
        await this.enqueue(next.name, next.id)
      }
    })
  }

  private async pendingOf(name: string, key: string): Promise<FlowRow | undefined> {
    const [pending] = await this.rows().find({ name, key, state: 'pending' }, { orderBy: [{ field: 'id', direction: 'asc' }], limit: 1 })
    return pending
  }

  private async enqueue(name: string, id: string): Promise<void> {
    const now = this.clock.now().toISOString()
    await this.database.outbox.add([{ id: uuidV7(), queue: name, event: JSON.stringify({ name, flow: id }), status: 'pending', attempts: 0, runAfter: now, lockedBy: null, lockedUntil: null, lastError: null, createdAt: now, updatedAt: now }])
    this.database.afterCommit(this.told)
  }

  private onWorker(name: string): void {
    this.served!.worker.registerFlow(name, { run: (id, signal) => this.run(id, signal), fail: id => this.fail(id) })
  }

  private runner(): UseCaseRunner {
    return this.served!.runner
  }

  private guardOf(name: string, key: string): string {
    return `${this.context}.${name}:${key}`
  }

  private rows(): Records<FlowRow> {
    return this.records ??= this.database.records<FlowRow>('newt_flow')
  }
}
