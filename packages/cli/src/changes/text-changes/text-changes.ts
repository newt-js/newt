import { envValues }          from '../../project/project'
import { addedImports }       from '../added-imports/added-imports'
import { CREATED }            from '../change-outcome'
import type { ChangeOutcome } from '../change-outcome'
import { UPDATED }            from '../change-outcome'
import { UP_TO_DATE }         from '../change-outcome'
import { notAsWritten }       from '../change-outcome'
import { codeTokens }         from '../code-tokens/code-tokens'
import { indexOfTokens }      from '../code-tokens/code-tokens'
import { spliced }            from '../text-edits'
import type { VirtualFiles }  from '../virtual-files/virtual-files'

export type CreateChange = { action: 'create', path: string, content: string, kept?: { needs: string[], warning: string } }

export type EnsureLinesChange = { action: 'ensure-lines', path: string, lines: string[] }

export type EnsureBlockChange = { action: 'ensure-block', path: string, name: string, block: string, rest: string }

export type RemoveUnchangedChange = { action: 'remove-unchanged', path: string, content: string, why: string }

export type CompleteEnvChange = { action: 'complete-env', path: string, variables: Record<string, string> }

export type InsertLinesChange = { action: 'insert-lines', path: string, anchor: string, position: 'before' | 'after' | 'end', lines: string[], imports: string[] }

export type ReplaceLineChange = { action: 'replace-line', path: string, line: string, with: string, imports: string[] }

export type AppendBlockChange = { action: 'append-block', path: string, block: string, imports: string[] }

export async function createFile({ path, content, kept }: CreateChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const text = await files.read(path)
  if (text !== null) {
    const lacking = kept && !kept.needs.every(needed => text.toLowerCase().includes(needed.toLowerCase()))
    return { status: 'skipped', note: 'already exists', warnings: lacking ? [`${path} was there already, so newt kept it: ${kept.warning}`] : [] }
  }
  await files.write(path, content)
  return CREATED
}

export async function removeUnchanged({ path, content, why }: RemoveUnchangedChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const text = await files.read(path)
  if (text === null) return { status: 'skipped', note: 'not there', warnings: [] }
  if (text !== content) return { status: 'skipped', note: 'changed', warnings: [`${path} was changed, so newt left it, though ${why}`] }
  await files.remove(path)
  return { status: 'removed', note: why, warnings: [] }
}

async function addLines(path: string, files: VirtualFiles, missing: (text: string) => string[]): Promise<ChangeOutcome> {
  const text = await files.read(path)
  const lines = missing(text ?? '')
  if (lines.length === 0) return UP_TO_DATE
  const separator = text === null || text === '' || text.endsWith('\n') ? '' : '\n'
  await files.write(path, `${text ?? ''}${separator}${lines.join('\n')}\n`)
  return text === null ? CREATED : UPDATED
}

export function ensureLines({ path, lines }: EnsureLinesChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const same = (line: string) => line.trim().replace(/\s+/g, ' ')
  return addLines(path, files, text => {
    const present = new Set(text.split('\n').map(same))
    return lines.filter(line => !present.has(same(line)))
  })
}

export function completeEnv({ path, variables }: CompleteEnvChange, files: VirtualFiles): Promise<ChangeOutcome> {
  return addLines(path, files, text => {
    const defined = envValues(text)
    return Object.entries(variables).filter(([name]) => !defined.has(name)).map(([name, value]) => `${name}=${value}`)
  })
}

const START = (name: string) => `<!-- ${name}:start -->`
const END = (name: string) => `<!-- ${name}:end -->`

export async function ensureBlock({ path, name, block, rest }: EnsureBlockChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const wrapped = `${START(name)}\n${block.replace(/\n*$/, '')}\n${END(name)}`
  const text = await files.read(path)
  if (text === null) {
    await files.write(path, `${wrapped}\n\n${rest.replace(/\n*$/, '')}\n`)
    return CREATED
  }
  const start = text.indexOf(START(name))
  const end = text.indexOf(END(name))
  if (start === -1 || end < start) {
    await files.write(path, `${wrapped}\n\n${text.replace(/^\n*/, '')}`)
    return UPDATED
  }
  const updated = spliced(text, start, end + END(name).length, wrapped)
  if (updated === text) return UP_TO_DATE
  await files.write(path, updated)
  return UPDATED
}

export async function appendBlock({ path, block, imports }: AppendBlockChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const text = await files.read(path)
  if (text === null) {
    return { status: 'skipped', note: 'not there', failed: true, warnings: [`${path} is not there, so newt did not add to it:\n${block}`] }
  }
  const [first = ''] = block.split('\n')
  if (indexOfTokens(codeTokens(text), codeTokens(first)) !== -1) return UP_TO_DATE
  await files.write(path, addedImports(`${text.replace(/\n*$/, '')}\n\n${block.replace(/\n*$/, '')}\n`, imports))
  return UPDATED
}

export async function insertLines({ path, anchor, position, lines, imports }: InsertLinesChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const text = await files.read(path) ?? ''
  const tokens = codeTokens(text)
  const held = indexOfTokens(tokens, codeTokens(lines.join('\n'))) !== -1
  if (held && addedImports(text, imports) === text) return UP_TO_DATE
  const anchored = codeTokens(anchor)
  const found = indexOfTokens(tokens, anchored)
  if (found === -1) {
    const what = [...imports, ...lines.map(line => line.trim())].join('; ')
    return notAsWritten(`${path} is not as newt wrote it, so newt did not change it: add ${what}`)
  }
  const block = lines.join('\n')
  const end = text.indexOf('\n', tokens[found + anchored.length - 1]!.end)
  const closing = position === 'end' ? closingOf(tokens, found + anchored.length - 1) : -1
  if (position === 'end' && closing === -1) {
    return notAsWritten(`${path} is not as newt wrote it, so newt did not change it: add ${[...imports, ...lines.map(line => line.trim())].join('; ')}`)
  }
  const at = position === 'before' ? text.lastIndexOf('\n', tokens[found]!.start - 1) + 1
    : position === 'end' ? text.lastIndexOf('\n', tokens[closing]!.start - 1) + 1
      : end === -1 ? text.length : end
  const inserted = held ? text : spliced(text, at, at, position === 'after' ? `\n${block}` : `${block}\n`)
  await files.write(path, addedImports(inserted, imports))
  return UPDATED
}

function closingOf(tokens: { text: string }[], open: number): number {
  if (tokens[open]?.text !== '{') return -1
  let depth = 0
  for (let at = open; at < tokens.length; at++) {
    if (tokens[at]!.text === '{') depth++
    if (tokens[at]!.text === '}' && --depth === 0) return at
  }
  return -1
}

export async function replaceLine(change: ReplaceLineChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, line, imports } = change
  const text = await files.read(path) ?? ''
  const tokens = codeTokens(text)
  const replaced = codeTokens(line)
  const at = indexOfTokens(tokens, replaced)
  if (at === -1 && indexOfTokens(tokens, codeTokens(change.with)) !== -1) {
    if (addedImports(text, imports) === text) return UP_TO_DATE
    await files.write(path, addedImports(text, imports))
    return UPDATED
  }
  if (at === -1) {
    const what = [...imports, change.with.trim()].join('; ')
    return notAsWritten(`${path} is not as newt wrote it, so newt did not change it: write ${what}`)
  }
  const [start, end] = [tokens[at]!.start, tokens[at + replaced.length - 1]!.end]
  await files.write(path, addedImports(spliced(text, start, end, change.with.trim()), imports))
  return UPDATED
}
