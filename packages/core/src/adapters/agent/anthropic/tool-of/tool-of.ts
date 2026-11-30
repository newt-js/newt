import type { default as Anthropic } from '@anthropic-ai/sdk'
import { z }                         from 'zod'
// --------------------------------------------------------
import type { AgentTool }            from '../../../../domain/agent/agent/agent'

/** A tool as Anthropic is told of it. Its input comes as it is written, unchecked: the tool checks it, and refuses it if it is not valid. */
export function toolOf({ name, description, input }: AgentTool): Anthropic.Tool {
  const { $schema: _, ...schema } = z.toJSONSchema(input, { io: 'input' })
  return { name, description, input_schema: schema as Anthropic.Tool.InputSchema, eager_input_streaming: true }
}
