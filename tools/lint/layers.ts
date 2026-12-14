import type { Rule } from 'eslint'
import { dirname }   from 'node:path'
import { resolve }   from 'node:path'
import { sep }       from 'node:path'

const ROOT = `${sep}packages${sep}core${sep}src${sep}`

const PORTS = ['database', 'files', 'cluster', 'email', 'agent']

/** Whether a file of layer `from` (a test or not) may import from layer `to`: the core's layers depend inwards only. */
function allowed(from: string, to: string, test: boolean): boolean {
  if (test && to.startsWith('adapters/') && (!from.startsWith('adapters/') || from === 'adapters/http' || to.endsWith('/memory'))) return true
  if (from === 'domain') return false
  if (from === 'application') return to === 'domain'
  if (['adapters/database/postgres', 'adapters/database/mysql', 'adapters/database/sqlite'].includes(from) && to === 'adapters/database/sql') return true
  // Every database keeps its transactions in the same scope.
  if (from.startsWith('adapters/database/') && to === 'adapters/database/transaction-scope') return true
  // An adapter of a port opens that port's memory adapter when a context keeps its data in memory, as its tests do.
  if (to.endsWith('/memory') && to.split('/')[1] === from.split('/')[1]) return true
  return to === 'domain' || to === 'application'
}

export function layerOf(file: string): string | null {
  const at = file.lastIndexOf(ROOT)
  if (at === -1) return null
  const parts = file.slice(at + ROOT.length).split(sep)
  if (parts.length < 2) return null
  if (parts[0] !== 'adapters') return parts[0]!
  return PORTS.includes(parts[1]!) && parts.length > 3 ? `adapters/${parts[1]}/${parts[2]}` : `adapters/${parts[1]}`
}

export const layers: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { outward: '{{from}} does not import from {{to}}: the core\'s layers depend inwards only' },
  },
  create(context) {
    const from = layerOf(context.filename)
    if (from === null) return {}
    const test = context.filename.endsWith('.test.ts')
    const check = (node: Rule.Node, path: unknown) => {
      if (typeof path !== 'string' || !path.startsWith('.')) return
      const to = layerOf(resolve(dirname(context.filename), path) + sep + 'x')
      if (to === null || to === from || allowed(from, to, test)) return
      context.report({ node, messageId: 'outward', data: { from, to } })
    }
    return {
      ImportDeclaration: node => check(node, node.source.value),
      ExportNamedDeclaration: node => check(node, node.source?.value),
      ExportAllDeclaration: node => check(node, node.source.value),
    }
  },
}
