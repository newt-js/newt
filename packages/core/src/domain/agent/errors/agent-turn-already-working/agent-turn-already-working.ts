import { ConflictError } from '../../../errors/conflict-error/conflict-error'

/** Another of its key started meanwhile: it waits for it. */
export class AgentTurnAlreadyWorking extends ConflictError {

  readonly code = 'agentTurn.already_working'

  constructor() {
    super('Another turn of the same key is at work')
  }

}
