import type { Server }    from 'bun'
import { z }              from 'zod'
// --------------------------------------------------------
import type { AgentTool } from '../../../../domain/agent/agent/agent'
import { usedTool }       from '../../../../domain/agent/used-tool/used-tool'

const PROTOCOL = '2025-06-18'
const METHOD_NOT_FOUND = -32601
const INVALID_PARAMS = -32602

const Call = z.object({ id: z.union([z.string(), z.number()]).optional(), method: z.string(), params: z.looseObject({}).default({}) })
const ToolCall = z.object({ name: z.string(), arguments: z.unknown().default({}) })

export type AgentToolsServerProps = {
  tools: AgentTool[]
  /** A tool of ours failed: the turn cannot go on. */
  onFailure: (error: unknown) => void
}

/** The tools of one turn over MCP, on this computer only, for who has its token. Closed with the turn. */
export class AgentToolsServer {

  static open(props: AgentToolsServerProps): AgentToolsServer {
    return new AgentToolsServer(props)
  }

  readonly url: string
  readonly token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')

  private readonly server: Server<undefined>

  private constructor(private readonly props: AgentToolsServerProps) {
    this.server = Bun.serve({ hostname: '127.0.0.1', port: 0, idleTimeout: 0, fetch: request => this.answer(request) })
    this.url = `http://127.0.0.1:${this.server.port}/mcp`
  }

  async close(): Promise<void> {
    await this.server.stop(true)
  }

  private async answer(request: Request): Promise<Response> {
    if (request.headers.get('authorization') !== `Bearer ${this.token}`) {
      return new Response(null, { status: 401 })
    }
    if (request.method !== 'POST') {
      return new Response(null, { status: 405 })
    }
    const call = Call.safeParse(await request.json().catch(() => null))
    if (!call.success) {
      return new Response(null, { status: 400 })
    }
    const { id, method, params } = call.data
    // A notification: there is nothing to say to it.
    if (id === undefined) {
      return new Response(null, { status: 202 })
    }
    return Response.json({ jsonrpc: '2.0', id, ...await this.resultOf(method, params) })
  }

  private async resultOf(method: string, params: Record<string, unknown>): Promise<Record<string, unknown>> {
    switch (method) {
      case 'initialize':
        return { result: { protocolVersion: params.protocolVersion ?? PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: 'newt', version: '1' } } }
      case 'ping':
        return { result: {} }
      case 'tools/list':
        return { result: { tools: this.props.tools.map(described) } }
      case 'tools/call':
        return this.called(params)
      default:
        return { error: { code: METHOD_NOT_FOUND, message: `There is no method ${method}` } }
    }
  }

  private async called(params: Record<string, unknown>): Promise<Record<string, unknown>> {
    const call = ToolCall.safeParse(params)
    if (!call.success) {
      return { error: { code: INVALID_PARAMS, message: 'A call says the name of a tool and its arguments' } }
    }
    try {
      const { text, isError } = await usedTool(this.props.tools, call.data.name, call.data.arguments)
      return { result: { content: [{ type: 'text', text }], isError } }
    } catch (error) {
      this.props.onFailure(error)
      return { result: { content: [{ type: 'text', text: 'It failed' }], isError: true } }
    }
  }

}

function described({ name, description, input }: AgentTool) {
  return { name, description, inputSchema: z.toJSONSchema(input, { io: 'input' }) }
}
