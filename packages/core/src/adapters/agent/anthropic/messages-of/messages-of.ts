import type { default as Anthropic } from '@anthropic-ai/sdk'
// --------------------------------------------------------
import type { AgentMessage }         from '../../../../domain/agent/agent/agent'

/** A conversation as Anthropic takes it: what the agent said is its own, and each of the others says who said it, so that none passes for another. */
export function messagesOf(messages: AgentMessage[]): Anthropic.MessageParam[] {
  return messages.map(({ author, text }) => author === null
    ? { role: 'assistant', content: text }
    : { role: 'user', content: JSON.stringify({ from: author, text }) })
}
