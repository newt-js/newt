import { afterEach }        from 'bun:test'
import { beforeEach }       from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { z }                from 'zod'
// --------------------------------------------------------
import { agentTool }        from '../../../../domain/agent/agent-tool/agent-tool'
import { ConflictError }    from '../../../../domain/errors/conflict-error/conflict-error'
import { AgentToolsServer } from './agent-tools-server'

class Full extends ConflictError {

  readonly code = 'table.full'

  constructor() {
    super('The table is full', {})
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
    if (people === 0) {
      throw new TypeError('Broken')
    }
    return { seated: people }
  },
})

let failures: unknown[]
let server: AgentToolsServer

beforeEach(() => {
  failures = []
  server = AgentToolsServer.open({ tools: [seat], onFailure: error => failures.push(error) })
})

afterEach(() => server.close())

function ask(body: unknown, { token = server.token, method = 'POST' } = {}): Promise<Response> {
  return fetch(server.url, { method, headers: { authorization: `Bearer ${token}` }, ...method === 'POST' && { body: JSON.stringify(body) } })
}

async function result(method: string, params: Record<string, unknown> = {}): Promise<unknown> {
  return (await ask({ jsonrpc: '2.0', id: 1, method, params })).json()
}

test('says who it is and the tools there are', async () => {
  expect(await result('initialize', { protocolVersion: '2025-11-25' })).toMatchObject({
    id: 1,
    result: { protocolVersion: '2025-11-25', capabilities: { tools: {} } },
  })
  expect(await result('ping')).toMatchObject({ result: {} })
  expect(await result('tools/list')).toMatchObject({
    result: { tools: [{ name: 'seat', description: 'Seats people.', inputSchema: { type: 'object', properties: { people: { type: 'number' } } } }] },
  })
  expect((await ask({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202)
})

test('a tool is used, and what it refuses is told', async () => {
  expect(await result('tools/call', { name: 'seat', arguments: { people: 4 } })).toMatchObject({
    result: { content: [{ type: 'text', text: '{"seated":4}' }], isError: false },
  })
  expect(await result('tools/call', { name: 'seat', arguments: { people: 9 } })).toMatchObject({ result: { isError: true } })
  expect(await result('tools/call', { name: 'seat', arguments: {} })).toMatchObject({ result: { isError: true } })
  expect(failures).toEqual([])
})

test('a failure of ours is told to whoever opened it, and not to the agent', async () => {
  expect(JSON.stringify(await result('tools/call', { name: 'seat', arguments: { people: 0 } }))).not.toContain('Broken')
  expect(failures).toMatchObject([{ message: 'Broken' }])
})

test('refuses what it does not know', async () => {
  expect(await result('resources/list')).toMatchObject({ error: { code: -32601 } })
  expect(await result('tools/call')).toMatchObject({ error: { code: -32602 } })
  expect((await ask('nothing')).status).toBe(400)
})

test('nothing without its token, and nothing but calls', async () => {
  expect((await ask({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, { token: 'other' })).status).toBe(401)
  expect((await ask(null, { method: 'GET' })).status).toBe(405)
})
