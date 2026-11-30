import type { AgentTurnEvents } from '../../../domain/agent/agent-turn-events/agent-turn-events'
import { AgentTurn }            from '../../../domain/agent/agent-turn/agent-turn'
import type { AgentTurnRow }    from '../../../domain/agent/agent-turn/agent-turn.schema'
import { Repository }           from '../../../domain/repository/repository/repository'
import type { ContextBase }     from '../../context/context-base/context-base'

/** The turns of every agent of a context, in newt's own table. */
export class AgentTurn_Repository extends Repository<AgentTurn, AgentTurnRow> {

  constructor(base: ContextBase, private readonly events: AgentTurnEvents) {
    super(base, base.database.records<AgentTurnRow>('newt_agent_turn'), { scope: 'none' })
  }

  protected toEntity(row: AgentTurnRow): AgentTurn {
    return AgentTurn.fromDTO(row, this.events)
  }

}
