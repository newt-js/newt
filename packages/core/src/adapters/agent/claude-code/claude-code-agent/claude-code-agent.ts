import { mkdtemp }                from 'node:fs/promises'
import { rm }                     from 'node:fs/promises'
import { tmpdir }                 from 'node:os'
import { join }                   from 'node:path'
import { z }                      from 'zod'
// --------------------------------------------------------
import type { Agent }             from '../../../../domain/agent/agent/agent'
import type { AgentConversation } from '../../../../domain/agent/agent/agent'
import type { AgentMessage }      from '../../../../domain/agent/agent/agent'
import type { AgentReply }        from '../../../../domain/agent/agent/agent'
import type { AgentUsage }        from '../../../../domain/agent/agent/agent'
import { AgentToolsServer }       from '../agent-tools-server/agent-tools-server'

/** Of our environment, what it needs to run and to find its own sign-in: the rest has our secrets. */
const ENVIRONMENT = ['HOME', 'LANG', 'LOGNAME', 'PATH', 'TMPDIR', 'USER']

const SETTINGS = {
  CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
  // It has no files where to read what does not fit.
  MAX_MCP_OUTPUT_TOKENS: '200000',
  ENABLE_TOOL_SEARCH: 'false',
}

const Usage = z.object({
  input_tokens: z.number().optional(),
  output_tokens: z.number().optional(),
  cache_read_input_tokens: z.number().optional(),
  cache_creation_input_tokens: z.number().optional(),
})

const Result = z.object({
  type: z.literal('result'),
  is_error: z.boolean(),
  result: z.string().optional(),
  subtype: z.string().optional(),
  num_turns: z.number().optional(),
  usage: Usage.optional(),
})
type Result = z.output<typeof Result>

export type ClaudeCodeAgentOptions = {
  /** That of the CLI, if none. */
  model?: string | undefined
  /** How much it thinks (`--effort`): that of the CLI, if none. */
  effort?: 'low' | 'medium' | 'high' | 'xhigh' | 'max' | undefined
  command?: string[]
  /** What it may take, and spend, in a turn. */
  minutes?: number
  usd?: number
}

/** Claude Code without a screen (claude -p), with the sign-in of this computer: alone in an empty folder, with our tools and none of its own. */
export class ClaudeCodeAgent implements Agent {

  private readonly model: string | undefined
  private readonly effort: ClaudeCodeAgentOptions['effort']
  private readonly command: string[]
  private readonly minutes: number
  private readonly usd: number

  constructor({ model, effort, command = ['claude'], minutes = 20, usd = 5 }: ClaudeCodeAgentOptions = {}) {
    this.model = model
    this.effort = effort
    this.command = command
    this.minutes = minutes
    this.usd = usd
  }

  async answer(conversation: AgentConversation): Promise<AgentReply> {
    conversation.signal?.throwIfAborted()
    const folder = await mkdtemp(join(tmpdir(), 'newt-agent-'))
    const failed = new AbortController()
    const server = new AgentToolsServer({ tools: conversation.tools, onFailure: error => failed.abort(error) })
    try {
      const signals = [failed.signal, AbortSignal.timeout(this.minutes * 60_000), ...conversation.signal ? [conversation.signal] : []]
      return await this.run(conversation, folder, server, AbortSignal.any(signals))
    } finally {
      await server.close()
      await rm(folder, { recursive: true, force: true })
    }
  }

  private async run({ guide, messages }: AgentConversation, folder: string, server: AgentToolsServer, signal: AbortSignal): Promise<AgentReply> {
    const guideFile = join(folder, 'guide.md')
    const toolsFile = join(folder, 'tools.json')
    const headers = { Authorization: `Bearer ${server.token}` }
    await Bun.write(guideFile, guide)
    await Bun.write(toolsFile, JSON.stringify({ mcpServers: { newt: { type: 'http', url: server.url, headers } } }))
    const child = Bun.spawn([
      ...this.command, '-p',
      ...this.model ? ['--model', this.model] : [],
      ...this.effort ? ['--effort', this.effort] : [],
      '--system-prompt-file', guideFile,
      '--tools', '',
      '--strict-mcp-config', '--mcp-config', toolsFile,
      '--allowedTools', 'mcp__newt',
      '--setting-sources', '',
      '--disable-slash-commands',
      '--no-session-persistence',
      '--max-budget-usd', String(this.usd),
      '--output-format', 'json',
    ], { cwd: folder, env: environment(), stdin: new Blob([promptOf(messages)]), stdout: 'pipe', stderr: 'pipe' })
    const started = performance.now()
    const stop = () => child.kill('SIGKILL')
    signal.addEventListener('abort', stop)
    try {
      if (signal.aborted) {
        stop()
      }
      const [out, problems] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
      signal.throwIfAborted()
      const result = Result.safeParse(jsonIn(out))
      return { text: answerIn(result, out, problems), usage: usageOf(result.data, performance.now() - started) }
    } finally {
      signal.removeEventListener('abort', stop)
    }
  }

}

function environment(): Record<string, string> {
  const ours = ENVIRONMENT.flatMap(name => Bun.env[name] === undefined ? [] : [[name, Bun.env[name]]])
  return { ...Object.fromEntries(ours), ...SETTINGS }
}

/** What it took: how many rounds, and how much of what it read was cached. */
function usageOf(result: Result | undefined, ms: number): AgentUsage | null {
  const usage = result?.usage
  if (usage === undefined) {
    return null
  }
  return {
    rounds: result?.num_turns ?? 0,
    ms: Math.round(ms),
    inputTokens: usage.input_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
  }
}

function answerIn({ success, data }: z.ZodSafeParseResult<Result>, out: string, problems: string): string {
  if (!success || data.is_error || !data.result?.trim()) {
    const why = success ? data.result ?? data.subtype : problems || out
    throw new Error(`Claude Code did not answer: ${why?.trim().slice(0, 500) || 'it said nothing'}`)
  }
  return data.result.trim()
}

/** With its verbose setting on, all its messages, the result the last one. */
function jsonIn(out: string): unknown {
  try {
    const said: unknown = JSON.parse(out)
    return Array.isArray(said) ? said.at(-1) : said
  } catch {
    return null
  }
}

/** A conversation as one prompt, which is all the CLI is told: each message in a line, so that none passes for another. */
function promptOf(messages: AgentMessage[]): string {
  const lines = messages.map(({ author, text }) => JSON.stringify({ from: author ?? 'you', text }))
  const before = lines.slice(0, -1)
  const last = lines.at(-1) ?? ''
  const said = before.length === 0 ? [] : ['The conversation so far, a message in each line, the oldest first:', before.join('\n')]
  return [...said, 'The message you answer:', last].join('\n\n')
}
