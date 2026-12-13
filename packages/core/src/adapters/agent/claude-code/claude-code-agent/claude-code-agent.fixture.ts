// A command in the place of the CLI, for the tests: it does what its prompt says with the tools it is given.
const args = Bun.argv.slice(2)
const after = (option: string) => args[args.indexOf(option) + 1]!
const { mcpServers: { newt: { url, headers } } } = await Bun.file(after('--mcp-config')).json()
const prompt = await Bun.stdin.text()
const script = JSON.parse(JSON.parse(prompt.split('\n').at(-1)!).text) as { call?: unknown, wait?: number, print?: string, isError?: boolean }

async function call(params: unknown): Promise<unknown> {
  const answer = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params }) })
  return answer.json()
}

const used = script.call === undefined ? null : await call(script.call)
await Bun.sleep(script.wait ?? 0)
const guide = await Bun.file(after('--system-prompt-file')).text()
const said = JSON.stringify({ guide, prompt, used, args, env: Object.keys(Bun.env), folder: process.cwd() })
console.log(script.print ?? JSON.stringify({ type: 'result', subtype: 'success', is_error: script.isError ?? false, result: said }))

export {}
