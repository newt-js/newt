import { default as ts }            from 'typescript'
// --------------------------------------------------------
import type { RemoveJsonKeyChange } from '../../commands/command'
import { CREATED }                  from '../change-outcome'
import type { ChangeOutcome }       from '../change-outcome'
import { UPDATED }                  from '../change-outcome'
import { UP_TO_DATE }               from '../change-outcome'
import type { VirtualFiles }        from '../virtual-files/virtual-files'

const DEFAULT_INDENT = '  '

/** Adds to a JSON or JSONC file what it lacks of `values`, by its text: what it has, its comments and its layout stay; creates it when it is not there. */
export async function completeJson(path: string, values: Record<string, unknown>, files: VirtualFiles): Promise<ChangeOutcome> {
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
  const { edits, conflicts } = jsonEdits(text, source, root, values, unit)
  const warnings = conflicts.map(conflict => `${path}: ${conflict}; newt left it as it is`)
  if (edits.length === 0) {
    return { status: 'skipped', note: 'up to date', warnings }
  }
  await files.write(path, appliedEdits(text, edits))
  return { status: 'updated', warnings }
}


/** Removes a key of a JSON file, or of its object `in`, while it holds `value`, once the file `whenMissing` is gone, by its text. */
export async function removeJsonKey({ path, in: parent, key, value, whenMissing }: RemoveJsonKeyChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const text = await files.read(path)
  if (text === null || await files.read(whenMissing) !== null) return UP_TO_DATE
  const source = ts.parseJsonText(path, text)
  const top = source.statements[0]?.expression
  const root = parent === undefined || !top || !ts.isObjectLiteralExpression(top) ? top
    : top.properties.find((each): each is ts.PropertyAssignment => ts.isPropertyAssignment(each) && propertyKey(each) === parent)?.initializer
  if (!root || !ts.isObjectLiteralExpression(root)) return UP_TO_DATE
  const property = root.properties.find((each): each is ts.PropertyAssignment => ts.isPropertyAssignment(each) && propertyKey(each) === key)
  if (!property || JSON.stringify(jsonValue(text, property.initializer, source)) !== JSON.stringify(value)) return UP_TO_DATE
  const after = text.slice(property.getEnd())
  const comma = /^\s*,/.exec(after)
  let from = property.getStart(source)
  let to = property.getEnd() + (comma ? comma[0].length : 0)
  if (!comma) {
    const before = text.slice(0, from)
    const previous = before.lastIndexOf(',')
    if (previous !== -1 && before.slice(previous + 1).trim() === '') from = previous
  }
  const lineStart = text.lastIndexOf('\n', from - 1)
  if (comma && text.slice(lineStart + 1, from).trim() === '') from = lineStart
  if (!comma) to = property.getEnd()
  await files.write(path, `${text.slice(0, from)}${text.slice(to)}`)
  return UPDATED
}

export type JsonEdits = { edits: TextEdit[], conflicts: string[] }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function written(value: unknown, indent: string, unit: string): string {
  return JSON.stringify(value, null, unit).split('\n').join(`\n${indent}`)
}

/** The edits that add to a JSON node what `wanted` has and it lacks, and the values it has that differ from `wanted`'s. */
export function jsonEdits(text: string, source: ts.SourceFile, node: ts.Expression, wanted: unknown, unit: string, at = ''): JsonEdits {
  if (ts.isObjectLiteralExpression(node) && isRecord(wanted)) {
    const indent = `${/([ \t]*)\S?$/.exec(text.slice(0, node.getEnd() - 1))?.[1] ?? ''}${unit}`
    const missing: string[] = []
    const result: JsonEdits = { edits: [], conflicts: [] }
    for (const [key, want] of Object.entries(wanted)) {
      const property = node.properties.find((each): each is ts.PropertyAssignment => ts.isPropertyAssignment(each) && propertyKey(each) === key)
      if (!property) {
        missing.push(`${JSON.stringify(key)}: ${written(want, indent, unit)}`)
        continue
      }
      const inner = jsonEdits(text, source, property.initializer, want, unit, at ? `${at}.${key}` : key)
      result.edits.push(...inner.edits)
      result.conflicts.push(...inner.conflicts)
    }
    if (missing.length > 0) result.edits.push(jsonInsertion(text, source, node, missing, unit))
    return result
  }
  if (ts.isArrayLiteralExpression(node) && Array.isArray(wanted)) {
    const indent = `${/([ \t]*)\S?$/.exec(text.slice(0, node.getEnd() - 1))?.[1] ?? ''}${unit}`
    const present = node.elements.map(each => jsonValue(text, each, source))
    const missing = wanted.filter(item => !present.some(each => same(each, item)))
    return { edits: missing.length === 0 ? [] : [jsonInsertion(text, source, node, missing.map(item => written(item, indent, unit)), unit)], conflicts: [] }
  }
  const current = jsonValue(text, node, source)
  return same(current, wanted) ? { edits: [], conflicts: [] } : { edits: [], conflicts: [`${at} is ${JSON.stringify(current)}, newt's is ${JSON.stringify(wanted)}`] }
}

type Container = ts.ObjectLiteralExpression | ts.ArrayLiteralExpression

/** The edit that adds entries at the end of an object or an array of a JSON file, laid out as it is: one per line, or on its line. */
export function jsonInsertion(text: string, source: ts.SourceFile, container: Container, entries: string[], unit: string): TextEdit {
  const items: readonly ts.Node[] = ts.isObjectLiteralExpression(container) ? container.properties : container.elements
  const start = container.getStart(source)
  const end = container.getEnd()
  const multiline = text.slice(start, end).includes('\n')
  const closing = /([ \t]*)\S?$/.exec(text.slice(0, end - 1))?.[1] ?? ''
  const last = items.at(-1)
  if (!last) {
    const kept = text.slice(start + 1, end - 1).trimEnd()
    if (kept.trim() !== '') {
      const added = multiline ? `\n${closing}${unit}${entries.join(`,\n${closing}${unit}`)}\n${closing}` : ` ${entries.join(', ')} `
      return { from: start + 1, to: end - 1, text: `${kept}${added}` }
    }
    const inside = multiline ? `\n${closing}${unit}${entries.join(`,\n${closing}${unit}`)}\n${closing}` : entries.join(', ')
    return { from: start + 1, to: end - 1, text: inside }
  }
  const comma = text.indexOf(',', last.getEnd())
  const trailing = comma !== -1 && comma < end - 1 && text.slice(last.getEnd(), comma).trim() === ''
  const at = trailing ? comma + 1 : last.getEnd()
  if (!multiline) {
    return { from: at, to: at, text: `${trailing ? ' ' : ', '}${entries.join(', ')}${trailing ? ',' : ''}` }
  }
  const indent = /([ \t]*)$/.exec(text.slice(0, last.getStart(source)))?.[1] ?? `${closing}${unit}`
  return { from: at, to: at, text: `${trailing ? '' : ','}\n${indent}${entries.join(`,\n${indent}`)}${trailing ? ',' : ''}` }
}

/** The value a node of a JSON or JSONC file holds. */
export function jsonValue(text: string, node: ts.Node, source: ts.SourceFile): unknown {
  return (ts.parseConfigFileTextToJson('value.json', `{"value": ${text.slice(node.getStart(source), node.getEnd())}}`).config as { value: unknown }).value
}

export type TextEdit = { from: number, to: number, text: string }

/** `text` with each edit made, by the positions in the text as it was. */
export function appliedEdits(text: string, edits: TextEdit[]): string {
  return edits.toSorted((a, b) => b.from - a.from).reduce((edited, { from, to, text: inserted }) => `${edited.slice(0, from)}${inserted}${edited.slice(to)}`, text)
}

export function propertyKey(property: ts.ObjectLiteralElementLike): string | undefined {
  const name = property.name
  if (!name) return undefined
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isPrivateIdentifier(name)) return name.text
  if (ts.isComputedPropertyName(name) && ts.isStringLiteral(name.expression)) return name.expression.text
  return undefined
}
