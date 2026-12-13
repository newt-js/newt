import { Entity }               from '../../entity/entity/entity'
import type { EntityInput }     from '../../entity/entity/entity'
import { ConflictError }        from '../../errors/errors'
import { NotFoundError }        from '../../errors/errors'
import { DomainEvent }          from '../../events/event/domain-event'
import type { Json }            from '../../events/event/event-record'
import type { AgentUsage }      from '../agent/agent'
import type { AgentTurnCall }   from './agent-turn.schema'
import type { AgentTurnDTO }    from './agent-turn.schema'
import { AgentTurnEventSchema } from './agent-turn.schema'
import type { AgentTurnFields } from './agent-turn.schema'
import { AgentTurnSchema }      from './agent-turn.schema'

/** An event of an agent's turns, named as its module says. */
function turnEvent(eventName: string) {
  return class extends DomainEvent<typeof AgentTurnEventSchema> {
    static readonly eventName = eventName
    static readonly schema = AgentTurnEventSchema
  }
}

/** The events of an agent's turns, named after its module: `<agent>.turnCreated`, and so on. */
export function agentTurnEvents(agent: string) {
  return {
    created: turnEvent(`${agent}.turnCreated`),
    updated: turnEvent(`${agent}.turnUpdated`),
    started: turnEvent(`${agent}.turnStarted`),
    /** Answered or failed: it is not taken again but by hand. */
    finished: turnEvent(`${agent}.turnFinished`),
  }
}

export type AgentTurnEvents = ReturnType<typeof agentTurnEvents>

export class AgentTurn extends Entity<typeof AgentTurnSchema> {

  private constructor(input: EntityInput<AgentTurnFields>, isNew: boolean, private readonly events: AgentTurnEvents) {
    super(AgentTurnSchema, input, isNew)
  }

  static fromDTO(dto: AgentTurnFields & { version: number }, events: AgentTurnEvents): AgentTurn {
    return new AgentTurn(dto, false, events)
  }

  static create(props: { agent: string, key: string, input: Json }, events: AgentTurnEvents): AgentTurn {
    const nothing = { output: null, failure: null, usage: null, calls: [], endedAt: null }
    const turn = new AgentTurn({ ...props, ...nothing, state: 'waiting' }, true, events)
    turn.trackEvent(new events.created(turn.told()))
    return turn
  }

  get state(): AgentTurnFields['state'] {
    return this.data.state
  }

  start(): void {
    this.change({ state: 'working' })
    this.trackEvent(new this.events.updated(this.told()))
    this.trackEvent(new this.events.started(this.told()))
  }

  answer({ output, usage, calls, now }: {
    output: Json,
    usage: AgentUsage | null,
    calls: AgentTurnCall[],
    now: Date,
  }): void {
    this.end({ state: 'answered', output, usage, calls, endedAt: now.toISOString() })
  }

  fail({ failure, usage, calls, now }: {
    failure: string,
    usage: AgentUsage | null,
    calls: AgentTurnCall[],
    now: Date,
  }): void {
    this.end({ state: 'failed', failure, usage, calls, endedAt: now.toISOString() })
  }

  /** It waits again, once it has failed. */
  retry(): void {
    if (this.data.state !== 'failed') {
      throw new AgentTurnNotFailed()
    }
    this.change({ state: 'waiting', failure: null, endedAt: null })
    this.trackEvent(new this.events.updated(this.told()))
  }

  as<Input extends Json, Output extends Json>(): AgentTurnDTO<Input, Output> {
    return this.toDTO() as AgentTurnDTO<Input, Output>
  }

  private end(ended: Partial<AgentTurnFields>): void {
    this.change(ended)
    this.trackEvent(new this.events.updated(this.told()))
    this.trackEvent(new this.events.finished(this.told()))
  }

  private told() {
    const { id, agent, key, state, failure, endedAt, createdAt, updatedAt } = this.data
    return { id, agent, key, state, failure, endedAt, createdAt, updatedAt }
  }

}

/** Another of its key started meanwhile: it waits for it. */
export class AgentTurnAlreadyWorking extends ConflictError {

  readonly code = 'agentTurn.already_working'

  constructor() {
    super('Another turn of the same key is at work')
  }

}

export class AgentTurnNotFailed extends ConflictError {

  readonly code = 'agentTurn.not_failed'

  constructor() {
    super('Only a turn that has failed is taken again')
  }

}

export class AgentTurnNotFound extends NotFoundError {

  readonly code = 'agentTurn.not_found'

  constructor() {
    super('There is no such turn')
  }

}
