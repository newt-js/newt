import type { z }         from 'zod'
// --------------------------------------------------------
import type { AgentTool } from '../agent/agent'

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
