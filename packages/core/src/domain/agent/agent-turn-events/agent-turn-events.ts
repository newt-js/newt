import { defineEvent }          from '../../events/define-event/define-event'
import { AgentTurnEventSchema } from '../agent-turn/agent-turn.schema'

/** The events of an agent's turns, named after its module: `<agent>.turnCreated`, and so on. */
export function agentTurnEvents<const Agent extends string>(agent: Agent) {
  return {
    created: defineEvent(`${agent}.turnCreated`, AgentTurnEventSchema),
    updated: defineEvent(`${agent}.turnUpdated`, AgentTurnEventSchema),
    started: defineEvent(`${agent}.turnStarted`, AgentTurnEventSchema),
    /** Answered or failed: it is not taken again but by hand. */
    finished: defineEvent(`${agent}.turnFinished`, AgentTurnEventSchema),
  }
}

export type AgentTurnEvents = ReturnType<typeof agentTurnEvents>
