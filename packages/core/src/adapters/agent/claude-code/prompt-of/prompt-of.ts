import type { AgentMessage } from '../../../../domain/agent/agent/agent'

/** A conversation as one prompt, which is all the CLI is told: each message in a line, so that none passes for another. */
export function promptOf(messages: AgentMessage[]): string {
  const lines = messages.map(({ author, text }) => JSON.stringify({ from: author ?? 'you', text }))
  const before = lines.slice(0, -1)
  const last = lines.at(-1) ?? ''
  const said = before.length === 0 ? [] : ['The conversation so far, a message in each line, the oldest first:', before.join('\n')]
  return [...said, 'The message you answer:', last].join('\n\n')
}
