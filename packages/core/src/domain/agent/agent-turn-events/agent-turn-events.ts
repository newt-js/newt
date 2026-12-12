import { DomainEvent }          from '../../events/event/domain-event'
import { AgentTurnEventSchema } from '../agent-turn/agent-turn.schema'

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
