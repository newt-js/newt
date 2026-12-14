import { default as Anthropic }   from '@anthropic-ai/sdk'
import { z }                      from 'zod'
// --------------------------------------------------------
import type { Agent }             from '../../../../domain/agent/agent/agent'
import type { AgentConversation } from '../../../../domain/agent/agent/agent'
import type { AgentMessage }      from '../../../../domain/agent/agent/agent'
import type { AgentReply }        from '../../../../domain/agent/agent/agent'
import type { AgentTool }         from '../../../../domain/agent/agent/agent'
import type { AgentUsage }        from '../../../../domain/agent/agent/agent'
import { usedTool }               from '../../../../domain/agent/used-tool/used-tool'

/** What else a call to the model may say, as Anthropic's API takes it: thinking, speed, service tier, and so on. */
export type AnthropicRequest = Omit<Anthropic.MessageCreateParamsNonStreaming, 'model' | 'max_tokens' | 'messages' | 'system' | 'tools' | 'stream'>

export type AnthropicAgentOptions = {
  model: Anthropic.Model
  /** ANTHROPIC_API_KEY, if none. */
  apiKey?: string | undefined
  /** Another endpoint that speaks Anthropic's API, as DeepSeek's. */
  baseURL?: string | undefined
  /** What it may write in each call. */
  maxTokens?: number | undefined
  effort?: NonNullable<Anthropic.OutputConfig['effort']> | undefined
  request?: AnthropicRequest | undefined
  /** How many calls an answer may take, and how long. */
  rounds?: number | undefined
  minutes?: number | undefined
  /** One of its own, for the tests. */
  client?: Pick<Anthropic, 'messages'> | undefined
}

/** Of what could not be read of a call, or a connection lost in it, how many times it is asked again. */
const RETRIES = 2

/** Anthropic's models through its API, with the loop of newt: it calls the model, uses the tools it asks for, and calls it again with what they gave, until it answers. */
export class AnthropicAgent implements Agent {

  private readonly client: Pick<Anthropic, 'messages'>
  private readonly params: Omit<Anthropic.MessageCreateParamsNonStreaming, 'messages' | 'system' | 'tools' | 'stream'>
  private readonly rounds: number
  private readonly minutes: number

  constructor({ model, apiKey, baseURL, maxTokens = 32_000, effort, request, rounds = 50, minutes = 20, client }: AnthropicAgentOptions) {
    this.client = client ?? new Anthropic({ ...apiKey ? { apiKey } : {}, ...baseURL ? { baseURL } : {} })
    // What it is given each time is the last part of what it read the time before: it reads that from its cache.
    const effortOf = effort ? { output_config: { ...request?.output_config, effort } } : {}
    this.params = { cache_control: { type: 'ephemeral' }, ...request, ...effortOf, model, max_tokens: maxTokens }
    this.rounds = rounds
    this.minutes = minutes
  }

  async answer({ guide, messages, tools, signal }: AgentConversation): Promise<AgentReply> {
    signal?.throwIfAborted()
    const given = AbortSignal.any([AbortSignal.timeout(this.minutes * 60_000), ...signal ? [signal] : []])
    const started = performance.now()
    const said = messagesOf(messages)
    const described = tools.map(toolOf)
    const usage: AgentUsage = { rounds: 0, ms: 0, inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0 }
    while (usage.rounds < this.rounds) {
      const message = await this.call({ ...this.params, system: guide, messages: said, tools: described }, given)
      counted(usage, message.usage)
      if (message.stop_reason === 'refusal' || message.stop_reason === 'max_tokens') {
        throw new Error(message.stop_reason === 'refusal' ? 'The model refused to answer' : 'The model ran out of tokens: give it more, maxTokens')
      }
      said.push({ role: 'assistant', content: message.content })
      const uses = message.content.filter(block => block.type === 'tool_use')
      if (message.stop_reason === 'pause_turn') {
        continue
      }
      if (uses.length === 0) {
        return { text: textOf(message), usage: { ...usage, ms: Math.round(performance.now() - started) } }
      }
      const results: Anthropic.ToolResultBlockParam[] = []
      for (const use of uses) {
        const { text, isError } = await usedTool(tools, use.name, use.input)
        results.push({ type: 'tool_result', tool_use_id: use.id, content: text, is_error: isError })
      }
      said.push({ role: 'user', content: results })
    }
    throw new Error(`The model did not answer in ${this.rounds} calls`)
  }

  private async call(params: Anthropic.MessageStreamParams, signal: AbortSignal): Promise<Anthropic.Message> {
    for (let retry = 0; ; retry++) {
      try {
        return await this.client.messages.stream(params, { signal }).finalMessage()
      } catch (error) {
        if (signal.aborted || retry === RETRIES || !isRetried(error)) {
          throw error
        }
      }
    }
  }

}

/** A tool's input it wrote and could not be read, or a connection lost: not what the API said of the call. */
function isRetried(error: unknown): boolean {
  return !(error instanceof Anthropic.APIError) || error instanceof Anthropic.APIConnectionError
}

function counted(usage: AgentUsage, of: Anthropic.Usage): void {
  usage.rounds += 1
  usage.inputTokens += of.input_tokens
  usage.cacheReadTokens += of.cache_read_input_tokens ?? 0
  usage.cacheWriteTokens += of.cache_creation_input_tokens ?? 0
  usage.outputTokens += of.output_tokens
}

function textOf(message: Anthropic.Message): string {
  const text = message.content.flatMap(block => block.type === 'text' ? [block.text] : []).join('\n\n').trim()
  if (text === '') {
    throw new Error('The model said nothing')
  }
  return text
}

/** A conversation as Anthropic takes it: what the agent said is its own, and each of the others says who said it, so that none passes for another. */
function messagesOf(messages: AgentMessage[]): Anthropic.MessageParam[] {
  return messages.map(({ author, text }) => author === null
    ? { role: 'assistant', content: text }
    : { role: 'user', content: JSON.stringify({ from: author, text }) })
}

/** A tool as Anthropic is told of it. Its input comes as it is written, unchecked: the tool checks it, and refuses it if it is not valid. */
function toolOf({ name, description, input }: AgentTool): Anthropic.Tool {
  const { $schema: _, ...schema } = z.toJSONSchema(input, { io: 'input' })
  return { name, description, input_schema: schema as Anthropic.Tool.InputSchema, eager_input_streaming: true }
}
