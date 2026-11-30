import { expect }                 from 'bun:test'
import { test }                   from 'bun:test'
import { z }                      from 'zod'
// --------------------------------------------------------
import { agentTool }              from '../../../../domain/agent/agent-tool/agent-tool'
import type { AgentConversation } from '../../../../domain/agent/agent/agent'
import { ScriptedAgent }          from './scripted-agent'

const COUNT = agentTool({ name: 'count', description: 'Counts.', input: z.strictObject({}), run: async () => 3 })

const TURN: AgentConversation = { guide: 'You count.', messages: [{ author: 'Ana', text: 'How many?' }], tools: [COUNT] }

test('does what it is told, answer by answer, with the tools it is given', async () => {
  const agent = new ScriptedAgent()
    .next(async use => `There are ${(await use('count')).text}`)
    .next(async (_, { messages }) => `To ${messages[0]?.author}`)

  expect(await agent.answer(TURN)).toEqual({ text: 'There are 3', usage: null })
  expect(await agent.answer(TURN)).toEqual({ text: 'To Ana', usage: null })
  expect(agent.conversations).toEqual([TURN, TURN])
})

test('with nothing told to do, it fails', async () => {
  await expect(new ScriptedAgent().answer(TURN)).rejects.toThrow('not been told')
})

test('an answer given up does not start', async () => {
  const agent = new ScriptedAgent().next(async () => 'Late')

  await expect(agent.answer({ ...TURN, signal: AbortSignal.abort() })).rejects.toThrow()
  expect(agent.conversations).toEqual([])
})
