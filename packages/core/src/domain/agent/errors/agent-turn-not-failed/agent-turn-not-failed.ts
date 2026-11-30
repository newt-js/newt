import { ConflictError } from '../../../errors/conflict-error/conflict-error'

export class AgentTurnNotFailed extends ConflictError {

  readonly code = 'agentTurn.not_failed'

  constructor() {
    super('Only a turn that has failed is taken again')
  }

}
