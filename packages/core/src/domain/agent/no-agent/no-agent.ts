import type { Agent }      from '../agent/agent'
import type { AgentReply } from '../agent/agent'

/** Where there is no agent: what it is asked fails. */
export class NoAgent implements Agent {

  async answer(): Promise<AgentReply> {
    throw new Error('There is no agent here')
  }

}
