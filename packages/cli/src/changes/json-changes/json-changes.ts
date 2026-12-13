import { default as ts }      from 'typescript'
// --------------------------------------------------------
import { CREATED }            from '../change-outcome'
import type { ChangeOutcome } from '../change-outcome'
import { UPDATED }            from '../change-outcome'
import { UP_TO_DATE }         from '../change-outcome'
import { nameOf }             from '../code-changes/code-changes'
import type { TextEdit }      from '../text-edits'
import { appliedEdits }       from '../text-edits'
import { spliced }            from '../text-edits'
import type { VirtualFiles }  from '../virtual-files/virtual-files'

/** `sorted`: a key it lacks goes where its order puts it, in an object whose keys are in order, as package managers keep dependencies. */
export type CompleteJsonChange = { action: 'complete-json', path: string, values: Record<string, unknown>, sorted?: true }

export type RemoveJsonKeyChange = { action: 'remove-json-key', path: string, in?: string, key: string, value: unknown, whenMissing: string }

const DEFAULT_INDENT = '  '

/** Adds to a JSON or JSONC file what it lacks of `values`, by its text: what it has, its comments and its layout stay; creates it when it is not there. */
export async function completeJson(path: string, values: Record<string, unknown>, files: VirtualFiles, sorted = false): Promise<ChangeOutcome> {
  const text = await files.read(path)
  if (text === null) {
    await files.write(path, `${JSON.stringify(values, null, DEFAULT_INDENT)}\n`)
    return CREATED
  }
  const source = ts.parseJsonText(path, text)
  const root = source.statements[0]?.expression
  if (ts.parseConfigFileTextToJson(path, text).error || !root || !ts.isObjectLiteralExpression(root)) {
    return { status: 'skipped', note: 'not valid JSON', failed: true, warnings: [`${path} is not valid JSON, so newt left it as it is: add to it ${JSON.stringify(values)}`] }
  }
  const unit = /^([ \t]+)\S/m.exec(text)?.[1] ?? DEFAULT_INDENT
  const { edits, conflicts } = jsonEdits(text, source, root, values, unit, '', sorted)
  const warnings = conflicts.map(conflict => `${path}: ${conflict}; newt left it as it is`)
  if (edits.length === 0) return { ...UP_TO_DATE, warnings }
  await files.write(path, appliedEdits(text, edits))
  return { ...UPDATED, warnings }
}

/** Removes a key of a JSON file, or of its object `in`, while it holds `value`, once the file `whenMissing` is gone, by its text. */
export async function removeJsonKey({ path, in: parent, key, value, whenMissing }: RemoveJsonKeyChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const text = await files.read(path)
  if (text === null || await files.read(whenMissing) !== null) return UP_TO_DATE
  const source = ts.parseJsonText(path, text)
  const top = source.statements[0]?.expression
  const root = parent === undefined || !top || !ts.isObjectLiteralExpression(top) ? top
    : propertyOf(top, parent)?.initializer
  if (!root || !ts.isObjectLiteralExpression(root)) return UP_TO_DATE
  const property = propertyOf(root, key)
  if (!property || !same(jsonValue(text, property.initializer, source), value)) return UP_TO_DATE
  const comma = /^\s*,/.exec(text.slice(property.getEnd()))
  let from = property.getStart(source)
  if (comma) {
    const lineStart = text.lastIndexOf('\n', from - 1)
    if (text.slice(lineStart + 1, from).trim() === '') from = lineStart
  } else {
    const previous = text.lastIndexOf(',', from - 1)
    if (previous !== -1 && text.slice(previous + 1, from).trim() === '') from = previous
  }
  await files.write(path, spliced(text, from, property.getEnd() + (comma?.[0].length ?? 0), ''))
  return UPDATED
}

type JsonEdits = { edits: TextEdit[], conflicts: string[] }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const propertyOf = (object: ts.ObjectLiteralExpression, key: string) =>
  object.properties.find((each): each is ts.PropertyAssignment => ts.isPropertyAssignment(each) && nameOf(each) === key)

function written(value: unknown, indent: string, unit: string): string {
  return JSON.stringify(value, null, unit).split('\n').join(`\n${indent}`)
}

/** The edits that add to a JSON node what `wanted` has and it lacks, and the values it has that differ from `wanted`'s. */
function jsonEdits(text: string, source: ts.SourceFile, node: ts.Expression, wanted: unknown, unit: string, at = '', sorted = false): JsonEdits {
  const indent = `${/([ \t]*)\S?$/.exec(text.slice(0, node.getEnd() - 1))?.[1] ?? ''}${unit}`
  if (ts.isObjectLiteralExpression(node) && isRecord(wanted)) {
    const missing: string[] = []
    const result: JsonEdits = { edits: [], conflicts: [] }
    for (const [key, want] of Object.entries(wanted)) {
      const property = propertyOf(node, key)
      if (!property) {
        missing.push(`${JSON.stringify(key)}: ${written(want, indent, unit)}`)
        continue
      }
      const inner = jsonEdits(text, source, property.initializer, want, unit, at ? `${at}.${key}` : key, sorted)
      result.edits.push(...inner.edits)
      result.conflicts.push(...inner.conflicts)
    }
    const keys = node.properties.map(each => nameOf(each) ?? '')
    const inOrder = sorted && keys.every((key, index) => index === 0 || keys[index - 1]! <= key)
    const last: string[] = []
    const before = new Map<ts.ObjectLiteralElementLike, string[]>()
    for (const entry of inOrder ? missing.toSorted() : missing) {
      const key = JSON.parse(entry.slice(0, entry.indexOf(':'))) as string
      const after = inOrder ? node.properties.find(each => (nameOf(each) ?? '') > key) : undefined
      if (after === undefined) last.push(entry)
      else before.set(after, [...before.get(after) ?? [], entry])
    }
    // Before the first key after them, and the comment above it, laid out as that one is.
    for (const [after, entries] of before) {
      const start = ts.getLeadingCommentRanges(text, after.getFullStart())?.[0]?.pos ?? after.getStart(source)
      const lineStart = text.lastIndexOf('\n', start - 1) + 1
      const indent = text.slice(lineStart, start)
      result.edits.push({ from: start, text: entries.map(entry => indent.trim() === '' ? `${entry},\n${indent}` : `${entry}, `).join('') })
    }
    if (last.length > 0) result.edits.push(jsonInsertion(text, source, node, last, unit))
    return result
  }
  if (ts.isArrayLiteralExpression(node) && Array.isArray(wanted)) {
    const present = node.elements.map(each => jsonValue(text, each, source))
    const missing = wanted.filter(item => !present.some(each => same(each, item)))
    return { edits: missing.length === 0 ? [] : [jsonInsertion(text, source, node, missing.map(item => written(item, indent, unit)), unit)], conflicts: [] }
  }
  const current = jsonValue(text, node, source)
  return same(current, wanted) ? { edits: [], conflicts: [] } : { edits: [], conflicts: [`${at} is ${JSON.stringify(current)}, newt's is ${JSON.stringify(wanted)}`] }
}

type Container = ts.ObjectLiteralExpression | ts.ArrayLiteralExpression

/** The edit that adds entries at the end of an object or an array of a JSON file, laid out as it is: one per line, or on its line. */
function jsonInsertion(text: string, source: ts.SourceFile, container: Container, entries: string[], unit: string): TextEdit {
  const items: readonly ts.Node[] = ts.isObjectLiteralExpression(container) ? container.properties : container.elements
  const start = container.getStart(source)
  const end = container.getEnd()
  const multiline = text.slice(start, end).includes('\n')
  const closing = /([ \t]*)\S?$/.exec(text.slice(0, end - 1))?.[1] ?? ''
  const last = items.at(-1)
  if (!last) {
    // What the empty object or array holds, its comments, is kept.
    const kept = text.slice(start + 1, end - 1).trimEnd()
    const one = kept ? ` ${entries.join(', ')} ` : entries.join(', ')
    return { from: start + 1, to: end - 1, text: `${kept}${multiline ? `\n${closing}${unit}${entries.join(`,\n${closing}${unit}`)}\n${closing}` : one}` }
  }
  const comma = text.indexOf(',', last.getEnd())
  const trailing = comma !== -1 && comma < end - 1 && text.slice(last.getEnd(), comma).trim() === ''
  const at = trailing ? comma + 1 : last.getEnd()
  if (!multiline) {
    return { from: at, text: `${trailing ? ' ' : ', '}${entries.join(', ')}${trailing ? ',' : ''}` }
  }
  const indent = /([ \t]*)$/.exec(text.slice(0, last.getStart(source)))?.[1] ?? `${closing}${unit}`
  return { from: at, text: `${trailing ? '' : ','}\n${indent}${entries.join(`,\n${indent}`)}${trailing ? ',' : ''}` }
}

/** The value a node of a JSON or JSONC file holds. */
function jsonValue(text: string, node: ts.Node, source: ts.SourceFile): unknown {
  return (ts.parseConfigFileTextToJson('value.json', `{"value": ${text.slice(node.getStart(source), node.getEnd())}}`).config as { value: unknown }).value
}
