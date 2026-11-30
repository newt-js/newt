import { default as Anthropic }       from '@anthropic-ai/sdk'
import { expect }                     from 'bun:test'
import { test }                       from 'bun:test'
import { z }                          from 'zod'
// --------------------------------------------------------
import { agentTool }                  from '../../../../domain/agent/agent-tool/agent-tool'
import type { AgentConversation }     from '../../../../domain/agent/agent/agent'
import { ConflictError }              from '../../../../domain/errors/conflict-error/conflict-error'
import { AnthropicAgent }             from './anthropic-agent'
import type { AnthropicAgentOptions } from './anthropic-agent'

class Full extends ConflictError {

  readonly code = 'table.full'

  constructor() {
    super('The table is full')
  }

}

const seat = agentTool({
  name: 'seat',
  description: 'Seats people.',
  input: z.strictObject({ people: z.number() }),
  run: async ({ people }) => {
    if (people > 8) {
      throw new Full()
    }
    return { seated: people }
  },
})

const CONVERSATION: AgentConversation = {
  guide: 'You seat people.',
  messages: [{ author: 'Ana', text: 'Four of us' }, { author: null, text: 'Where?' }, { author: 'Ana', text: 'Inside' }],
  tools: [seat],
}

const USAGE = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 20 }

type Said = Partial<Anthropic.Message> | Error

function message(content: unknown[], stop_reason = 'end_turn'): Said {
  return { content: content as Anthropic.ContentBlock[], stop_reason: stop_reason as Anthropic.StopReason, usage: USAGE as Anthropic.Usage }
}

/** An agent whose model says, call by call, what it is told to: what it was sent is kept. */
function agentSaying(said: Said[], options: Partial<AnthropicAgentOptions> = {}) {
  const sent: Anthropic.MessageStreamParams[] = []
  const client = {
    messages: {
      stream: (params: Anthropic.MessageStreamParams) => {
        sent.push(structuredClone(params))
        const next = said.shift()
        return { finalMessage: async () => next instanceof Error ? Promise.reject(next) : next }
      },
    },
  } as unknown as Pick<Anthropic, 'messages'>
  return { agent: new AnthropicAgent({ model: 'claude-opus-5-5', client, ...options }), sent }
}

const SEAT_FOUR = { type: 'tool_use', id: 'tu_1', name: 'seat', input: { people: 4 } } as const

test('it uses the tools the model asks for, and gives it back what they gave, until it answers', async () => {
  const { agent, sent } = agentSaying([message([SEAT_FOUR], 'tool_use'), message([{ type: 'text', text: 'Seated.' }])], { effort: 'high', maxTokens: 1000 })

  const reply = await agent.answer(CONVERSATION)

  expect(reply).toEqual({ text: 'Seated.', usage: { rounds: 2, ms: expect.any(Number), inputTokens: 20, cacheReadTokens: 200, cacheWriteTokens: 40, outputTokens: 10 } })
  expect(sent[0]).toMatchObject({ model: 'claude-opus-5-5', max_tokens: 1000, system: 'You seat people.', cache_control: { type: 'ephemeral' }, output_config: { effort: 'high' } })
  expect(sent[0]?.messages).toEqual([
    { role: 'user', content: '{"from":"Ana","text":"Four of us"}' },
    { role: 'assistant', content: 'Where?' },
    { role: 'user', content: '{"from":"Ana","text":"Inside"}' },
  ])
  expect(sent[0]?.tools?.[0]).toMatchObject({ name: 'seat', description: 'Seats people.', eager_input_streaming: true, input_schema: { type: 'object' } })
  expect(sent[1]?.messages.slice(3)).toEqual([
    { role: 'assistant', content: [SEAT_FOUR] },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu_1', content: '{"seated":4}', is_error: false }] },
  ])
})

test('what a tool refuses is told to the model as its error, for it to try otherwise', async () => {
  const { agent, sent } = agentSaying([message([{ ...SEAT_FOUR, input: { people: 9 } }], 'tool_use'), message([{ type: 'text', text: 'Too many.' }])])

  await agent.answer(CONVERSATION)

  expect(sent[1]?.messages.at(-1)).toEqual({ role: 'user', content: [{ type: 'tool_result', tool_use_id: 'tu_1', content: '{"message":"The table is full"}', is_error: true }] })
})

test('what else a call says, Anthropic\'s API takes it as it is', async () => {
  const { agent, sent } = agentSaying([message([{ type: 'text', text: 'Fast.' }])], { request: { speed: 'fast', cache_control: null } })

  await agent.answer(CONVERSATION)

  expect(sent[0]).toMatchObject({ speed: 'fast', cache_control: null })
})

test('a call it could not read is made again, and what the API refused is not', async () => {
  const { agent } = agentSaying([new SyntaxError('Unexpected end'), message([{ type: 'text', text: 'Again.' }])])
  expect((await agent.answer(CONVERSATION)).text).toBe('Again.')

  const refused = new Anthropic.BadRequestError(400, undefined, 'Bad request', new Headers())
  const { agent: other } = agentSaying([refused, message([{ type: 'text', text: 'Never.' }])])
  await expect(other.answer(CONVERSATION)).rejects.toThrow(refused)
})

test('a refusal, an answer cut short or one that never ends is not an answer', async () => {
  await expect(agentSaying([message([], 'refusal')]).agent.answer(CONVERSATION)).rejects.toThrow('refused')
  await expect(agentSaying([message([SEAT_FOUR], 'max_tokens')]).agent.answer(CONVERSATION)).rejects.toThrow('ran out of tokens')
  await expect(agentSaying([message([{ type: 'text', text: ' ' }])]).agent.answer(CONVERSATION)).rejects.toThrow('said nothing')
  const asking = [message([SEAT_FOUR], 'tool_use'), message([SEAT_FOUR], 'tool_use')]
  await expect(agentSaying(asking, { rounds: 2 }).agent.answer(CONVERSATION)).rejects.toThrow('did not answer in 2 calls')
})

test('given up, it does not call the model', async () => {
  const { agent, sent } = agentSaying([message([{ type: 'text', text: 'Late.' }])])

  await expect(agent.answer({ ...CONVERSATION, signal: AbortSignal.abort() })).rejects.toThrow()
  expect(sent).toEqual([])
})
