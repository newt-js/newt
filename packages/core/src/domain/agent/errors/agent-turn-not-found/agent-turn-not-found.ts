import { NotFoundError } from '../../../errors/not-found-error/not-found-error'

export class AgentTurnNotFound extends NotFoundError {

  readonly code = 'agentTurn.not_found'

  constructor() {
    super('There is no such turn')
  }

}
