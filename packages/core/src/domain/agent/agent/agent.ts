import type { z } from 'zod'

/** One of what is said: by someone, by their name, or by the agent, who has none. */
export type AgentMessage = { author: string | null, text: string }

/** What an agent may use as it answers. What it gives is told to it as JSON; what it refuses, as its error. */
export type AgentTool = {
  name: string
  /** What it is for, and when to use it: all the agent knows of it. */
  description: string
  input: z.ZodObject
  run: (input: unknown) => Promise<unknown>
}

/** All an agent is given to answer once: it remembers nothing of what it answered before. */
export type AgentConversation = {
  /** Who it is and how it works. */
  guide: string
  /** The conversation, the oldest first: the last one is whom it answers. */
  messages: AgentMessage[]
  tools: AgentTool[]
  /** To give it up before it ends: it throws, as any answer that could not end. */
  signal?: AbortSignal | undefined
}

/** What an answer took: the model's calls, and the tokens it read, from its cache or not, and wrote. */
export type AgentUsage = {
  rounds: number
  ms: number
  inputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  outputTokens: number
}

/** What it answers, and what it took, if its model says. */
export type AgentReply = { text: string, usage: AgentUsage | null }

/** Who converses, whoever is behind it: it uses the tools it is given, as many times as it takes, and nothing else, and answers. */
export type Agent = {
  answer(conversation: AgentConversation): Promise<AgentReply>
}

export type AgentToolProps<Input extends z.ZodObject> = {
  name: string
  description: string
  input: Input
  run: (input: z.output<Input>) => Promise<unknown>
}

/** A tool that runs only with an input of its schema. */
export function agentTool<Input extends z.ZodObject>({ run, ...tool }: AgentToolProps<Input>): AgentTool {
  return { ...tool, run: async input => run(tool.input.parse(input)) }
}

/** Where there is no agent: what it is asked fails. */
export class NoAgent implements Agent {

  async answer(): Promise<AgentReply> {
    throw new Error('There is no agent here')
  }

}
