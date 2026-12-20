export function fitting(...ways: string[]): string {
  return ways.find(way => way.split('\n').every(line => line.length <= 80)) ?? ways.at(-1)!
}

export function fittedCall(indent: string, head: string, args: string[], tail = ''): string {
  const line = `${indent}${head}(${args.join(', ')})${tail}`
  return line.length <= 80 ? line : `${indent}${head}(\n${args.map(arg => `${indent}  ${arg},`).join('\n')}\n${indent})${tail}`
}

const ESCAPES: Record<string, string> = { '\\': '\\\\', '\'': '\\\'', '\n': '\\n', '\r': '\\r' }

export function quoted(text: string): string {
  return `'${[...text].map(char => ESCAPES[char] ?? char).join('')}'`
}
