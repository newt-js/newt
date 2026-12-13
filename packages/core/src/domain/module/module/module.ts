import type { EventBus }     from '../../events/event-bus'
import type { EventSource }  from '../../events/event-bus'
import type { HandlerQueue } from '../../events/event-bus'
import type { Subscription } from '../../events/event-bus'
import { queueOf }           from '../../events/event-of-queue/event-of-queue'
import type { EventMeta }    from '../../events/event/event-record'
import type { Json }         from '../../events/event/event-record'
import { flowNameOf }        from '../../flow/flow/flow'
import type { FlowCall }     from '../../flow/flows'
import type { Step }         from '../../flow/flows'
import { captureScopes }     from '../../scope/scope'
import { UseCaseRunner }     from '../../use-case/use-case-runner/use-case-runner'
import type { Task }         from '../task/task'
import { useCaseOfTask }     from '../task/task'
import type { Worker }       from '../worker/worker'
import { useCaseOfWorker }   from '../worker/worker'

export const MODULE_BRAND: unique symbol = Symbol.for('@newt-js/core/module')

export type BrandedModule = { readonly name: string, readonly useCaseRunner: { readonly registry: { readonly context: string } } }

export function isModule(value: unknown): value is BrandedModule {
  return typeof value === 'object' && value !== null && (value as { [MODULE_BRAND]?: unknown })[MODULE_BRAND] === true
}

/** Where a module's tasks are scheduled: its context's `base.schedules`. */
export type TaskSchedules = { define(name: string, cron: string): EventSource<Json> & { readonly name: string } }

/** What a module is made with, of its context's base: who runs its use cases, and the bus its events go by. */
export type ModuleBase = { readonly useCaseRunner: UseCaseRunner, readonly bus: EventBus }

/** A module is named with one word in camelCase, `oauthSigningKey`; never `newt…`, as newt's own tables are. */
const MODULE_NAME = /^(?!newt[A-Z0-9])[a-z][A-Za-z0-9]*$/

/** A word in camelCase, from one in kebab, snake or PascalCase, or from the old `<feature>[<module>]`. */
const camel = (word: string) => word
  .replace(/[-_.[\]/]+([a-zA-Z0-9])/g, (_, next: string) => next.toUpperCase())
  .replace(/\W+$/, '')
  .replace(/^[A-Z]/, first => first.toLowerCase())

/** The error of a module whose name is not one word in camelCase. */
function moduleNameError(name: string): Error {
  const fixed = camel(name)
  const isNewt = /^newt[A-Z0-9]/.test(name)
  const advice = isNewt ? ': newt… names newt\'s own tables' : MODULE_NAME.test(fixed) ? `: write '${fixed}'` : ''
  return new Error(`A module is named with one word in camelCase, as 'oauthSigningKey': '${name}' is not${advice}`)
}

/** A key of flows says whose wait for each other, as `proposal:42`: it ends a guard's name, so it has no dots or spaces. */
const FLOW_KEY = /^[^.\s]+$/

export abstract class Module {

  get [MODULE_BRAND](): true {
    return true
  }

  readonly useCaseRunner: UseCaseRunner

  /** The bus of its context: its events go by it, `created: new DomainEventEmitter(this.bus, Order_Created)`. */
  protected readonly bus: EventBus

  constructor(
    public readonly name: string,
    base: ModuleBase,
    deps?: object,
  ) {
    if (!MODULE_NAME.test(name)) {
      throw moduleNameError(name)
    }
    this.useCaseRunner = base.useCaseRunner
    this.bus = base.bus
    base.useCaseRunner.registry?.module(this, deps)
  }

  on<TPayload, K extends UseCaseName<this>, TSeen extends TPayload = TPayload>(
    event: EventSource<TPayload> & { readonly name: string },
    useCase: K,
    ...[args, options]: Reaction<this[K], TPayload, TSeen>
  ): () => void {
    const queue = options?.queue ?? queueOf(this.name, useCase, event.name) as HandlerQueue
    if (!queue.startsWith(`${this.name}.`)) {
      throw new Error(`${this.name}.on(${event.name}, '${useCase}'): a queue said by hand is still ${this.name}'s, '${this.name}.<use case>_on_${event.name}', not '${queue}': leave queue out, and on names it`)
    }
    const run = this[useCase] as (...values: unknown[]) => unknown
    const subscription: Subscription<TPayload, TSeen> = {
      strategy: 'handler',
      queue,
      ...(options?.attempts === undefined ? {} : { attempts: options.attempts }),
      ...(options?.when === undefined ? {} : { when: options.when }),
    }
    return event.subscribe<TSeen>((payload, meta: EventMeta) => run.apply(this, args ? args(payload, meta) : []), subscription)
  }

  /** Runs `worker` on its event, from now on: its context does, for each worker the module holds in a field. */
  addWorker<D, TPayload>(worker: Worker<this, D, TPayload>, deps: D): () => void {
    const event = worker.event(deps)
    const subscription: Subscription<TPayload, TPayload> = {
      strategy: 'handler',
      queue: queueOf(this.name, useCaseOfWorker(this.name, worker), event.name) as HandlerQueue,
      ...(worker.attempts === undefined ? {} : { attempts: worker.attempts }),
      ...(worker.when === undefined ? {} : { when: (payload: TPayload) => worker.when!(payload) }),
    }
    return event.subscribe((payload, meta) => worker.run(this, payload, meta), subscription)
  }

  /** The ticks of its tasks' schedules, by use case: what describes the module tells them among its events. */
  readonly ticks: Record<string, EventSource<Json> & { readonly name: string }> = {}

  /** Runs `task` at its cron, from now on: its context does, for each task the module holds in a field. */
  addTask(task: Task<this>, schedules: TaskSchedules): () => void {
    const useCase = useCaseOfTask(this.name, task)
    const tick = schedules.define(`${this.name}.${useCase}`, task.cron)
    this.ticks[useCase] = tick
    const queue = queueOf(this.name, useCase, tick.name) as HandlerQueue
    return tick.subscribe(() => task.run(this), { strategy: 'handler', queue })
  }

  /**
   * One of its flows, to defer in a save (`persist(entity, { defer: [...] })`): it runs nothing, it says what is to run,
   * in the scopes it is asked in. Those of a key wait for each other, and one waiting already takes in another.
   */
  protected flow<Input extends Json>(method: (step: Step, input: Input) => Promise<void>, input: Input, options: { key?: string | undefined } = {}): FlowCall {
    const flow = flowNameOf(method)
    if (flow === undefined) {
      throw new Error(`${this.name}.flow is given a method that is not a @Flow()`)
    }
    const { key } = options
    if (key !== undefined && !FLOW_KEY.test(key)) {
      throw new Error(`The key of a flow has no dots or spaces, as proposal:42, not '${key}'`)
    }
    return { flow: `${this.name}.${flow}`, input, key: key ?? null, scopes: captureScopes() }
  }
}

type UseCaseName<M> = Exclude<keyof M & string, keyof Module>

export type Reaction<UseCase, TPayload, TSeen extends TPayload> =
  UseCase extends (...values: infer Args) => unknown
    ? [] extends Args
      ? [args?: (payload: TSeen, meta: EventMeta) => Args, options?: ReactionOptions<TPayload, TSeen>]
      : [args: (payload: TSeen, meta: EventMeta) => Args, options?: ReactionOptions<TPayload, TSeen>]
    : never

export type ReactionOptions<TPayload, TSeen extends TPayload> = {
  queue?: HandlerQueue
  attempts?: number
  when?: ((payload: TPayload) => payload is TSeen) | ((payload: TPayload) => boolean)
}
