import type { EntityInput }     from '../../entity/entity-input'
import { Entity }               from '../../entity/entity/entity'
import type { Json }            from '../../events/event/json'
import type { AgentTurnEvents } from '../agent-turn-events/agent-turn-events'
import type { AgentUsage }      from '../agent/agent'
import { AgentTurnNotFailed }   from '../errors/agent-turn-not-failed/agent-turn-not-failed'
import type { AgentTurnCall }   from './agent-turn.schema'
import type { AgentTurnDTO }    from './agent-turn.schema'
import type { AgentTurnFields } from './agent-turn.schema'
import { AgentTurnSchema }      from './agent-turn.schema'

export type AgentTurnCreateProps = { agent: string, key: string, input: Json }

/** What it took, whatever it ended with. */
export type AgentTurnEndProps = { usage: AgentUsage | null, calls: AgentTurnCall[], now: Date }

export class AgentTurn extends Entity<typeof AgentTurnSchema> {

  private constructor(input: EntityInput<AgentTurnFields>, isNew: boolean, private readonly events: AgentTurnEvents) {
    super(AgentTurnSchema, input, isNew)
  }

  static fromDTO(dto: AgentTurnFields & { version: number }, events: AgentTurnEvents): AgentTurn {
    return new AgentTurn(dto, false, events)
  }

  static create(props: AgentTurnCreateProps, events: AgentTurnEvents): AgentTurn {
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

  answer({ output, usage, calls, now }: AgentTurnEndProps & { output: Json }): void {
    this.end({ state: 'answered', output, usage, calls, endedAt: now.toISOString() })
  }

  fail({ failure, usage, calls, now }: AgentTurnEndProps & { failure: string }): void {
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
