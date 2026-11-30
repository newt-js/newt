import type { Agent }             from '../../../../domain/agent/agent/agent'
import type { AgentConversation } from '../../../../domain/agent/agent/agent'
import type { AgentReply }        from '../../../../domain/agent/agent/agent'
import type { UsedTool }          from '../../../../domain/agent/used-tool/used-tool'
import { usedTool }               from '../../../../domain/agent/used-tool/used-tool'

/** An answer as it is told to go: it uses tools, as an agent would, and says what it answers. */
export type ScriptedAnswer = (use: (tool: string, input?: unknown) => Promise<UsedTool>, conversation: AgentConversation) => Promise<string>

/** An agent that does what it is told, answer by answer: for the tests. */
export class ScriptedAgent implements Agent {

  /** Those it has been given, the first one first. */
  readonly conversations: AgentConversation[] = []

  private readonly script: ScriptedAnswer[] = []

  /** What it does in the next answer it has not been told of. */
  next(turn: ScriptedAnswer): this {
    this.script.push(turn)
    return this
  }

  async answer(conversation: AgentConversation): Promise<AgentReply> {
    conversation.signal?.throwIfAborted()
    this.conversations.push(conversation)
    const scripted = this.script.shift()
    if (!scripted) {
      throw new Error('The agent has not been told what to answer')
    }
    return { text: await scripted((tool, input = {}) => usedTool(conversation.tools, tool, input), conversation), usage: null }
  }

}
