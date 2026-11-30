import { afterEach }               from 'bun:test'
import { beforeEach }              from 'bun:test'
import { expect }                  from 'bun:test'
import { test }                    from 'bun:test'
import { z }                       from 'zod'
// --------------------------------------------------------
import { ScriptedAgent }           from '../../../adapters/agent/scripted/scripted-agent/scripted-agent'
import { MemoryDatabase }          from '../../../adapters/database/memory/memory-database/memory-database'
import { agentTool }               from '../../../domain/agent/agent-tool/agent-tool'
import type { AgentTurnDTO }       from '../../../domain/agent/agent-turn/agent-turn.schema'
import type { Agent }              from '../../../domain/agent/agent/agent'
import { AgentTurnNotFailed }      from '../../../domain/agent/errors/agent-turn-not-failed/agent-turn-not-failed'
import { NotFoundError }           from '../../../domain/errors/not-found-error/not-found-error'
import type { FlowCall }           from '../../../domain/flow/flow-call'
import { Flow }                    from '../../../domain/flow/flow/flow'
import type { Step }               from '../../../domain/flow/step'
import { UseCase }                 from '../../../domain/use-case/use-case/use-case'
import { MemoryCluster }           from '../../cluster/memory-cluster/memory-cluster'
import type { ContextBase }        from '../../context/context-base/context-base'
import type { TestContext }        from '../../testing/test-context/test-context'
import { testContext }             from '../../testing/test-context/test-context'
import { AgentModule }             from './agent-module'
import type { AgentModuleOptions } from './agent-module'
import type { AgentWork }          from './agent-module'

class Empty extends NotFoundError {

  readonly code = 'shelf.empty'

  constructor() {
    super('There is none left')
  }

}

const COUNT = agentTool({
  name: 'count',
  description: 'Counts what is left.',
  input: z.strictObject({ of: z.string() }),
  run: async ({ of }) => {
    if (of === 'none') {
      throw new Empty()
    }
    return 3
  },
})

type Asked = { text: string }
type Said = { said: string }

class Echo extends AgentModule<Asked, Said> {

  readonly finished: string[] = []

  constructor(base: ContextBase, options: AgentModuleOptions) {
    super('echo', base, {}, options)
  }

  @UseCase()
  async say(key: string, text: string): Promise<AgentTurnDTO<Asked, Said>> {
    return this.ask(key, { text })
  }

  @UseCase()
  async again(id: string): Promise<AgentTurnDTO<Asked, Said>> {
    return this.retry(id)
  }

  @UseCase()
  async next(key: string): Promise<void> {
    await this.start({ key })
  }

  @UseCase()
  async read(key: string): Promise<AgentTurnDTO<Asked, Said>[]> {
    return (await this.turnsOf(key, { size: 10 })).items
  }

  @UseCase()
  async end(id: string): Promise<void> {
    this.finished.push((await this.turn(id)).input.text)
  }

  protected async work({ input }: AgentTurnDTO<Asked, Said>, agent: Agent): Promise<AgentWork<Said>> {
    if (input.text === 'moved') {
      return { failure: 'moved' }
    }
    const { text } = await agent.answer({ guide: 'You echo.', messages: [{ author: 'Ana', text: input.text }], tools: [COUNT] })
    return { output: { said: text } }
  }

}

/** Each shop its own agent, as its settings say. */
class Shops extends Echo {

  readonly asked: string[] = []

  constructor(base: ContextBase, private readonly agents: Record<string, Agent>) {
    super(base, {})
  }

  protected override async agentOf({ key }: AgentTurnDTO<Asked, Said>): Promise<Agent> {
    this.asked.push(key)
    return this.agents[key]!
  }

}

/** What each turn answered said, told by a flow it defers. */
class Teller extends Echo {

  readonly told: string[] = []

  constructor(base: ContextBase) {
    super(base, { agent })
  }

  protected override answered({ id }: AgentTurnDTO<Asked, Said>): FlowCall[] {
    return [this.flow(this.tell, { id })]
  }

  @Flow()
  private async tell(step: Step, { id }: { id: string }): Promise<void> {
    const said = await step('turn', async () => (await this.turn(id)).output?.said ?? null)
    this.told.push(said ?? 'nothing')
  }

}

let context: TestContext
let agent: ScriptedAgent

beforeEach(() => {
  context = testContext({ name: 'shop', cluster: new MemoryCluster(), database: new MemoryDatabase() })
  agent = new ScriptedAgent()
})

afterEach(async () => {
  await context.close()
})

function echo(options: Partial<AgentModuleOptions> = {}): Echo {
  const module = new Echo(context.base, { agent, ...options })
  module.on(module.events.finished, 'end', turn => [turn.id])
  return module
}

test('a turn asked for is taken by its agent, and keeps what it answered and each tool it used', async () => {
  const module = echo()
  agent.next(async use => `${(await use('count', { of: 'pears' })).text} ${(await use('count', { of: 'none' })).text}`)

  await module.say('shelf:1', 'How many?')
  await context.settle()

  const [turn] = await module.read('shelf:1')
  expect(turn).toMatchObject({ agent: 'echo', key: 'shelf:1', state: 'answered', input: { text: 'How many?' }, failure: null })
  expect(turn?.output?.said).toBe('3 {"message":"There is none left"}')
  expect(turn?.calls).toEqual([
    { tool: 'count', ms: expect.any(Number), isRefused: false, why: null },
    { tool: 'count', ms: expect.any(Number), isRefused: true, why: '{"message":"There is none left"}' },
  ])
  expect(turn?.endedAt).not.toBeNull()
  expect(module.finished).toEqual(['How many?'])
})

test('those of a key are taken one at a time, the oldest first, and those of another key do not wait for them', async () => {
  const module = echo()
  const order: string[] = []
  for (let each = 0; each < 3; each++) {
    agent.next(async (_, { messages }) => {
      order.push(messages[0]!.text)
      return 'Done'
    })
  }

  await module.say('shelf:1', 'first')
  await module.say('shelf:1', 'second')
  await module.say('shelf:2', 'other')
  await context.settle()

  expect(order.filter(text => text !== 'other')).toEqual(['first', 'second'])
  expect((await module.read('shelf:1')).map(({ state }) => state)).toEqual(['answered', 'answered'])
})

test('the next one of a module that starts it waits for it to, once the one before is answered', async () => {
  const module = echo({ next: 'told' })
  agent.next(async () => 'One').next(async () => 'Two')

  await module.say('shelf:1', 'first')
  await module.say('shelf:1', 'second')
  await context.settle()
  expect((await module.read('shelf:1')).map(({ state }) => state)).toEqual(['waiting', 'answered'])

  await module.next('shelf:1')
  await context.settle()
  expect((await module.read('shelf:1')).map(({ state }) => state)).toEqual(['answered', 'answered'])
})

test('what keeps its agent from answering fails it, as what its module says, and once failed it is taken again by hand', async () => {
  const module = echo()

  const lost = await module.say('shelf:1', 'Hello')
  await module.say('shelf:2', 'moved')
  await context.settle()
  expect((await module.read('shelf:1'))[0]).toMatchObject({ state: 'failed', failure: 'agent' })
  expect((await module.read('shelf:2'))[0]).toMatchObject({ state: 'failed', failure: 'moved' })
  expect(module.finished.toSorted()).toEqual(['Hello', 'moved'])

  agent.next(async () => 'Hi')
  await module.again(lost.id)
  await context.settle()
  expect((await module.read('shelf:1'))[0]).toMatchObject({ state: 'answered', failure: null, output: { said: 'Hi' } })
  await expect(module.again(lost.id)).rejects.toThrow(AgentTurnNotFailed)
})

test('a turn answered defers the flows its module says, in its save, and one failed defers none', async () => {
  const module = new Teller(context.base)
  agent.next(async () => 'Hi')

  await module.say('shelf:1', 'Hello')
  await module.say('shelf:2', 'moved')
  await context.settle()

  expect(module.told).toEqual(['Hi'])
  expect(await context.base.database.records('newt_flow').find()).toEqual([expect.objectContaining({ name: 'echo.tell', state: 'done' })])
})

test('a key has no dots or spaces, which its guard is named with', async () => {
  await expect(echo().say('shelf.1', 'Hello')).rejects.toThrow('no dots or spaces')
})

test('a module may say the agent of each turn, which is asked for only when the turn uses it', async () => {
  const other = new ScriptedAgent()
  const module = new Shops(context.base, { 'shop:1': agent, 'shop:2': other })
  agent.next(async () => 'From one')
  other.next(async () => 'From two')

  await module.say('shop:1', 'Hi')
  await module.say('shop:2', 'Hi')
  await module.say('shop:3', 'moved')
  await context.settle()

  expect((await module.read('shop:1'))[0]?.output?.said).toBe('From one')
  expect((await module.read('shop:2'))[0]?.output?.said).toBe('From two')
  expect((await module.read('shop:3'))[0]?.failure).toBe('moved')
  expect(module.asked.toSorted()).toEqual(['shop:1', 'shop:2'])
})
