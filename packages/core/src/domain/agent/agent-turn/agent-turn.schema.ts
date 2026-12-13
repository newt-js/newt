import { z }               from 'zod'
// --------------------------------------------------------
import type { Json }       from '../../events/event/event-record'
import type { Row }        from '../../repository/records'
import type { AgentUsage } from '../agent/agent'

/** How a turn goes: it waits its key's turn, works, and ends answered or failed. */
export const AgentTurnState = z.enum(['waiting', 'working', 'answered', 'failed'])
export type AgentTurnState = z.output<typeof AgentTurnState>

/** A tool the agent used in a turn: how long it took, and why it refused it, if it did. */
export type AgentTurnCall = { tool: string, ms: number, isRefused: boolean, why: string | null }

/** A turn of an agent: what it was asked, under which key it waits for the one before, and what it ended with. */
export const AgentTurnSchema = z.object({
  id: z.string(),
  /** The module of the agent. */
  agent: z.string(),
  /** Those of a key are taken one at a time, the oldest first. */
  key: z.string(),
  state: AgentTurnState,
  input: z.custom<Json>(value => value !== undefined),
  output: z.custom<Json>(value => value !== undefined).nullable(),
  /** Why it failed: `agent` if the agent could not answer, or what its module says. */
  failure: z.string().nullable(),
  usage: z.custom<AgentUsage>(value => value !== null && typeof value === 'object').nullable(),
  calls: z.custom<AgentTurnCall[]>(Array.isArray),
  endedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

/** What a turn tells of itself: what it was asked and answered is read from it. */
export const AgentTurnEventSchema = AgentTurnSchema.pick({ id: true, agent: true, key: true, state: true, failure: true, endedAt: true, createdAt: true, updatedAt: true })

export type AgentTurnFields = z.infer<typeof AgentTurnSchema>
export type AgentTurnRow = Row<typeof AgentTurnSchema>
export type AgentTurnEventDTO = z.infer<typeof AgentTurnEventSchema>

/** A turn as its module reads it, with what it was asked and answered as it keeps them. */
export type AgentTurnDTO<Input extends Json = Json, Output extends Json = Json> = Omit<AgentTurnFields, 'input' | 'output'> & {
  input: Input
  output: Output | null
}
