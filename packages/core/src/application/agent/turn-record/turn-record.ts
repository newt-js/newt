import type { AgentTurnCall }     from '../../../domain/agent/agent-turn/agent-turn.schema'
import type { Agent }             from '../../../domain/agent/agent/agent'
import type { AgentConversation } from '../../../domain/agent/agent/agent'
import type { AgentReply }        from '../../../domain/agent/agent/agent'
import type { AgentTool }         from '../../../domain/agent/agent/agent'
import type { AgentUsage }        from '../../../domain/agent/agent/agent'
import { refusalOf }              from '../../../domain/agent/used-tool/used-tool'
import { log }                    from '../../platform/log/log'

/** Of a refusal, what is kept. */
const WHY = 2_000

/** What a turn took as it goes: each tool its agent used, and what its answers took, all of them. */
export class TurnRecord {

  readonly calls: AgentTurnCall[] = []
  usage: AgentUsage | null = null

  private agent: Promise<Agent> | null = null

  /** Its agent is asked for when it first answers: a turn that ends before has none. */
  constructor(private readonly agentOf: () => Promise<Agent>, private readonly name: string) {}

  /** Its agent, which tells it all it does. */
  readonly answering: Agent = {
    answer: async (conversation: AgentConversation): Promise<AgentReply> => {
      this.agent ??= this.agentOf()
      const reply = await (await this.agent).answer({ ...conversation, tools: conversation.tools.map(tool => this.recorded(tool)) })
      this.usage = added(this.usage, reply.usage)
      return reply
    },
  }

  private recorded(tool: AgentTool): AgentTool {
    return {
      ...tool,
      run: async input => {
        const started = performance.now()
        try {
          const output = await tool.run(input)
          this.called({ tool: tool.name, ms: elapsed(started), isRefused: false, why: null })
          return output
        } catch (error) {
          const why = refusalOf(error)
          this.called({ tool: tool.name, ms: elapsed(started), isRefused: why !== null, why: why === null ? null : JSON.stringify(why).slice(0, WHY) })
          throw error
        }
      },
    }
  }

  private called(call: AgentTurnCall): void {
    this.calls.push(call)
    // What it refused, to see what the agent gets wrong.
    log.info(`[${this.name}] a tool`, call)
  }

}

function elapsed(started: number): number {
  return Math.round(performance.now() - started)
}

function added(one: AgentUsage | null, other: AgentUsage | null): AgentUsage | null {
  if (one === null || other === null) {
    return one ?? other
  }
  return {
    rounds: one.rounds + other.rounds,
    ms: one.ms + other.ms,
    inputTokens: one.inputTokens + other.inputTokens,
    cacheReadTokens: one.cacheReadTokens + other.cacheReadTokens,
    cacheWriteTokens: one.cacheWriteTokens + other.cacheWriteTokens,
    outputTokens: one.outputTokens + other.outputTokens,
  }
}
