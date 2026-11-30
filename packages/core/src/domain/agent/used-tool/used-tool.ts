import { ZodError }       from 'zod'
// --------------------------------------------------------
import { KnownError }     from '../../errors/known-error/known-error'
import type { AgentTool } from '../agent/agent'

/** What an agent is told of a tool it uses. */
export type UsedTool = { text: string, isError: boolean }

/** Uses a tool by its name. What it refuses is told to the agent, for it to try otherwise; what fails of ours ends its answer. */
export async function usedTool(tools: AgentTool[], name: string, input: unknown): Promise<UsedTool> {
  const tool = tools.find(each => each.name === name)
  if (!tool) {
    return refused({ message: `There is no tool ${name}`, tools: tools.map(each => each.name) })
  }
  try {
    return { text: JSON.stringify(await tool.run(input) ?? null), isError: false }
  } catch (error) {
    const why = refusalOf(error)
    if (why === null) {
      throw error
    }
    return refused(why)
  }
}

/** Why a tool refused what it was asked, as the agent is told; none, if it failed of ours. */
export function refusalOf(error: unknown): Record<string, unknown> | null {
  if (error instanceof KnownError) {
    return { message: error.message, ...error.params }
  }
  if (error instanceof ZodError) {
    return { message: 'The input is not valid', problems: error.issues.map(({ path, message }) => ({ path: path.join('.'), problem: message })) }
  }
  return null
}

function refused(why: Record<string, unknown>): UsedTool {
  return { text: JSON.stringify(why), isError: true }
}
