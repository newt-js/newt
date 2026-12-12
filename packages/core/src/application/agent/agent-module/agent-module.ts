import { z }                       from 'zod'
// --------------------------------------------------------
import type { AgentTurnEvents }    from '../../../domain/agent/agent-turn-events/agent-turn-events'
import { agentTurnEvents }         from '../../../domain/agent/agent-turn-events/agent-turn-events'
import { AgentTurn }               from '../../../domain/agent/agent-turn/agent-turn'
import type { AgentTurnDTO }       from '../../../domain/agent/agent-turn/agent-turn.schema'
import type { Agent }              from '../../../domain/agent/agent/agent'
import { AgentTurnAlreadyWorking } from '../../../domain/agent/errors/agent-turn-already-working/agent-turn-already-working'
import { AgentTurnNotFound }       from '../../../domain/agent/errors/agent-turn-not-found/agent-turn-not-found'
import { DomainEventEmitter }      from '../../../domain/events/domain-event-emitter/domain-event-emitter'
import type { Json }               from '../../../domain/events/event/json'
import type { FlowCall }           from '../../../domain/flow/flow-call'
import { Module }                  from '../../../domain/module/module/module'
import { mapPage }                 from '../../../domain/pagination/map-page/map-page'
import type { Page }               from '../../../domain/pagination/page'
import type { PageRequest }        from '../../../domain/pagination/page-request'
import { UseCase }                 from '../../../domain/use-case/use-case/use-case'
import type { ContextBase }        from '../../context/context-base/context-base'
import { log }                     from '../../platform/log/log'
import { AgentTurn_Repository }    from '../agent-turn-repository/agent-turn-repository'
import { TurnRecord }              from '../turn-record/turn-record'

/** A key says whose turns wait for each other, as `proposal:42`: no dots, no spaces. */
const Key = z.string().regex(/^[^.\s]+$/, 'A key has no dots or spaces')
const StartSchema = z.object({ key: Key })
const TakeSchema = z.object({ id: z.string() })

export type AgentModuleOptions = {
  /** The one of every turn; without it, the module says it with `agentOf`. */
  agent?: Agent | undefined
  /** A turn takes less: one at work for longer is lost, and those after it do not wait for it. */
  longest?: number | undefined
  /**
   * When the next turn of a key starts after one is answered: at once, or when the module starts it, once what the
   * answer left is saved (`this.on(saved, 'start', ...)`). A failed one lets the next start at once.
   */
  next?: 'answered' | 'told' | undefined
}

/** What a turn ends with: what it gives, or why it failed. */
export type AgentWork<Output extends Json> = { output: Output } | { failure: string }

/**
 * An agent: a module whose turns newt keeps, queues by key, and takes one at a time, and whose agent it records, each
 * tool it uses and what it took. Its module says what a turn does (`work`), and reacts to `events.finished`.
 */
export abstract class AgentModule<Input extends Json, Output extends Json> extends Module {

  readonly events

  private readonly turns: AgentTurn_Repository
  private readonly classes: AgentTurnEvents
  private readonly agent: Agent | undefined
  private readonly longest: number

  protected constructor(name: string, protected readonly base: ContextBase, deps: object, { agent, longest = 60 * 60_000, next = 'answered' }: AgentModuleOptions) {
    super(name, base, deps)
    const classes = this.classes = agentTurnEvents(name)
    this.events = {
      created: new DomainEventEmitter(this.bus, classes.created),
      updated: new DomainEventEmitter(this.bus, classes.updated),
      started: new DomainEventEmitter(this.bus, classes.started),
      finished: new DomainEventEmitter(this.bus, classes.finished),
    }
    this.turns = new AgentTurn_Repository(base, classes)
    this.agent = agent
    this.longest = longest
    const { created, updated, started, finished } = this.events
    // Its own use cases, as any agent has them: those of its module are not known here.
    const agentModule: AgentModule<Input, Output> = this
    agentModule.on(created, 'start', turn => [{ key: turn.key }])
    agentModule.on(updated, 'start', turn => [{ key: turn.key }], { when: turn => turn.state === 'failed' || turn.state === 'waiting' })
    agentModule.on(started, 'take', turn => [{ id: turn.id }])
    if (next === 'answered') {
      agentModule.on(finished, 'start', turn => [{ key: turn.key }], { when: turn => turn.state === 'answered' })
    }
  }

  /** The agent of a turn, asked for when it is first used: the module's own, unless the module says another. */
  protected async agentOf(_turn: AgentTurnDTO<Input, Output>): Promise<Agent> {
    if (this.agent === undefined) {
      throw new Error(`${this.name} has no agent: give it one, or say it in agentOf`)
    }
    return this.agent
  }

  /** The flows of its module a turn answered defers, kept with it in its save: none, unless its module says them. */
  protected answered(_turn: AgentTurnDTO<Input, Output>): FlowCall[] {
    return []
  }

  /** What a turn does, with the agent it is to use: whatever it throws fails it as `agent`, and it is not tried again on its own. */
  protected abstract work(turn: AgentTurnDTO<Input, Output>, agent: Agent): Promise<AgentWork<Output>>

  /** The next one of a key, the oldest, if there is none at work. Run when one comes, and when the one before has ended. */
  @UseCase()
  async start(input: z.input<typeof StartSchema>): Promise<void> {
    const { key } = StartSchema.parse(input)
    const [turn] = await this.turns.find({ agent: this.name, key, state: 'waiting' }, { orderBy: [{ field: 'id', direction: 'asc' }], limit: 1 })
    if (!turn || await this.isAtWork(key)) {
      return
    }
    turn.start()
    await this.turns.persist(turn, {
      guard: [`${this.base.name}.${this.name}.working:${key}`],
      before: async () => {
        if (await this.isAtWork(key)) {
          throw new AgentTurnAlreadyWorking()
        }
      },
    })
  }

  /** The agent takes it, which takes a while: it ends answered or failed, and one that has ended is not taken again. Run when it starts. */
  @UseCase({ retryOnConflict: false })
  async take(input: z.input<typeof TakeSchema>): Promise<void> {
    const { id } = TakeSchema.parse(input)
    const turn = await this.turnOf(id)
    if (turn.state !== 'working') {
      return
    }
    const asked = turn.as<Input, Output>()
    const record = new TurnRecord(() => this.agentOf(asked), this.name)
    const outcome = await this.outcomeOf(asked, record)
    const ended = { usage: record.usage, calls: record.calls, now: this.base.clock.now() }
    if ('failure' in outcome) {
      turn.fail({ ...ended, failure: outcome.failure })
    } else {
      turn.answer({ ...ended, output: outcome.output })
    }
    log.info(`[${this.name}] a turn`, { id, key: turn.as().key, state: turn.state, ...record.usage, tools: record.calls.length })
    await this.turns.persist(turn, { defer: 'failure' in outcome ? [] : this.answered(turn.as<Input, Output>()) })
  }

  /** One for a key, which waits for those before it: what it is asked is kept, to be given to `work`. */
  protected async ask(key: string, input: Input): Promise<AgentTurnDTO<Input, Output>> {
    const turn = AgentTurn.create({ agent: this.name, key: Key.parse(key), input }, this.classes)
    await this.turns.persist(turn)
    return turn.as()
  }

  /** One that failed, waiting again for its key's turn. */
  protected async retry(id: string): Promise<AgentTurnDTO<Input, Output>> {
    const turn = await this.turnOf(id)
    turn.retry()
    await this.turns.persist(turn)
    return turn.as()
  }

  protected async turn(id: string): Promise<AgentTurnDTO<Input, Output>> {
    return (await this.turnOf(id)).as()
  }

  /** Those of a key, the newest first. */
  protected async turnsOf(key: string, page: PageRequest): Promise<Page<AgentTurnDTO<Input, Output>>> {
    return mapPage(await this.turns.paginate({ agent: this.name, key }, page, { newestFirst: true }), each => each.as<Input, Output>())
  }

  private async outcomeOf(turn: AgentTurnDTO<Input, Output>, record: TurnRecord): Promise<AgentWork<Output>> {
    try {
      return await this.work(turn, record.answering)
    } catch (error) {
      log.error(`[${this.name}] the agent could not answer`, { id: turn.id, key: turn.key, error })
      return { failure: 'agent' }
    }
  }

  private async isAtWork(key: string): Promise<boolean> {
    const working = await this.turns.find({ agent: this.name, key, state: 'working' })
    const since = this.base.clock.now().getTime() - this.longest
    return working.some(each => Date.parse(each.as().updatedAt) > since)
  }

  private async turnOf(id: string): Promise<AgentTurn> {
    const [turn] = await this.turns.find({ id, agent: this.name }, { limit: 1 })
    if (!turn) {
      throw new AgentTurnNotFound()
    }
    return turn
  }

}
