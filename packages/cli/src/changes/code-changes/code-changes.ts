import { default as ts }      from 'typescript'
// --------------------------------------------------------
import { addedImports }       from '../added-imports/added-imports'
import { endOfLine }          from '../added-imports/added-imports'
import type { ChangeOutcome } from '../change-outcome'
import { UPDATED }            from '../change-outcome'
import { UP_TO_DATE }         from '../change-outcome'
import { notAsWritten }       from '../change-outcome'
import { block }              from '../text-edits'
import { spliced }            from '../text-edits'
import type { VirtualFiles }  from '../virtual-files/virtual-files'

export type AddClassMemberChange = { action: 'add-class-member', path: string, className: string, name: string, member: string, imports: string[] }

/** A property of an object: one a call is given (`M.initialize(base, { … })`), or the one a field starts as (`readonly events = { … }`). */
export type AddObjectPropertyChange = { action: 'add-object-property', path: string, key: string, value: string, imports: string[] }
  & ({ call: string, argument: number, createArgument?: boolean } | { field: string })

/** A property of a type, `type X = { … }`. */
export type AddTypePropertyChange = { action: 'add-type-property', path: string, type: string, key: string, value: string, imports: string[] }

/** An item of the list a function returns, `return [sales]`. */
export type AddReturnedItemChange = { action: 'add-returned-item', path: string, function: string, item: string }

/** The name a member of a class, an object or a type is declared by: `a`, `'a'`, `#a` or `['a']` are all `a`. */
export function nameOf({ name }: { name?: ts.PropertyName | undefined }): string | undefined {
  if (!name) return undefined
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text
  if (ts.isPrivateIdentifier(name)) return name.text.slice(1)
  if (ts.isComputedPropertyName(name) && ts.isStringLiteral(name.expression)) return name.expression.text
  return undefined
}

/** The class `name` a file declares. */
export const classIn = (source: ts.SourceFile, name: string) =>
  source.statements.find((statement): statement is ts.ClassDeclaration => ts.isClassDeclaration(statement) && statement.name?.text === name)

/** Adds a member at the end of a class, with its imports; one the class has already is left alone. */
export async function addClassMember(change: AddClassMemberChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, className, name, member, imports } = change
  const text = await files.read(path)
  const source = ts.createSourceFile(path, text ?? '', ts.ScriptTarget.Latest, true)
  const found = classIn(source, className)
  if (text === null || !found) {
    return notAsWritten(`${path} has no class ${className}, so newt did not change it: add to it\n${member}${imports.length > 0 ? `\nwith\n${imports.join('\n')}` : ''}`)
  }
  if (found.members.some(each => nameOf(each) === name)) return UP_TO_DATE
  const close = found.getEnd() - 1
  await files.write(path, addedImports(`${text.slice(0, close).trimEnd()}\n\n${member.replace(/\n*$/, '')}\n${text.slice(close)}`, imports))
  return UPDATED
}

type Found = { call: ts.CallExpression, object: ts.ObjectLiteralExpression | undefined }

/** What `found` gives for the first node of `node`, itself included, it gives something for. */
export function firstIn<T>(node: ts.Node, found: (node: ts.Node) => T | undefined): T | undefined {
  return found(node) ?? ts.forEachChild(node, child => firstIn(child, found))
}

const callIn = (source: ts.SourceFile, call: string, argument: number) => firstIn(source, (node): Found | undefined => {
  if (!ts.isCallExpression(node) || node.expression.getText(source) !== call) return undefined
  const object = node.arguments[argument]
  return !object || ts.isObjectLiteralExpression(object) ? { call: node, object } : undefined
})

/** The object a field of a class starts as: `readonly events = { … }`. */
const fieldIn = (source: ts.SourceFile, field: string) => firstIn(source, node =>
  ts.isPropertyDeclaration(node) && node.name.getText(source) === field && node.initializer && ts.isObjectLiteralExpression(node.initializer) ? node.initializer : undefined)

/** The indent of the line `at` is on. */
const indentAt = (text: string, at: number) => /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', at - 1) + 1))![0]

/** `text` with what is between `start` and `end` written `one`, or as `many` lays it out at its line's indent when it is `multiline` or that line would pass 80 characters. */
function fitted(text: string, start: number, end: number, one: string, many: (indent: string) => string, multiline = false): string {
  const edited = spliced(text, start, end, one)
  const lineEnd = edited.indexOf('\n', start)
  if (!multiline && (lineEnd === -1 ? edited.length : lineEnd) - (text.lastIndexOf('\n', start - 1) + 1) <= 80) return edited
  return spliced(text, start, end, many(indentAt(text, start)))
}

/**
 * Adds a property to an object, with its imports: to the one a call is given (`M.initialize(base, { … })`), or
 * to the one a field starts as (`readonly events = { … }`). A key it has already is left alone.
 */
export async function addObjectProperty(change: AddObjectPropertyChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, key, value, imports } = change
  const text = await files.read(path)
  const source = ts.createSourceFile(path, text ?? '', ts.ScriptTarget.Latest, true)
  const property = key === value ? key : `${key}: ${value}`
  if ('field' in change) {
    const object = fieldIn(source, change.field)
    if (text === null || !object) return notAsWritten(`${path} has no field ${change.field} that starts as an object, so newt did not change it: add ${key}: ${value} to it`)
    if (object.properties.some(each => nameOf(each) === key)) return UP_TO_DATE
    await files.write(path, addedImports(withProperty(text, source, object, property), imports))
    return UPDATED
  }
  const { call, argument, createArgument } = change
  const found = callIn(source, call, argument)
  const object = found?.object
  const creatable = found && !object && createArgument && found.call.arguments.length === argument
  if (text === null || (!object && !creatable)) return notAsWritten(`${path} calls no ${call} with an object, so newt did not change it: add ${key}: ${value} to it`)
  if (object?.properties.some(each => nameOf(each) === key)) return UP_TO_DATE
  const last = found!.call.arguments.at(-1)
  const at = last ? last.getEnd() : found!.call.getEnd() - 1
  const edited = object ? withProperty(text, source, object, property) : spliced(text, at, at, `${last ? ', ' : ''}${block('{', [property], '}', indentAt(text, at + 1), ',')}`)
  await files.write(path, addedImports(edited, imports))
  return UPDATED
}

/** `text` with a property added at the end of an object: on its line, `{ a, b }`, unless that line would pass 80 characters, or on one of its own, as the object is written. */
function withProperty(text: string, source: ts.SourceFile, object: ts.ObjectLiteralExpression, property: string): string {
  const [start, end] = [object.getStart(source), object.getEnd()]
  const last = object.properties.at(-1)
  if (!text.slice(start, end).includes('\n')) {
    const properties = [...object.properties.map(each => each.getText(source)), property]
    return fitted(text, start, end, `{ ${properties.join(', ')} }`, indent => block('{', properties, '}', indent, ','))
  }
  if (!last) return spliced(text, start, end, block('{', [property], '}', /([ \t]*)\}$/.exec(text.slice(0, end))?.[1] ?? '', ','))
  const indent = /([ \t]*)$/.exec(text.slice(0, last.getStart(source)))?.[1] ?? ''
  const { at, comma } = endOfLine(text, last.getEnd())
  if (text[at] !== '\n') {
    // The object closes on its last property's line: the new one goes before the close, as the last.
    const closing = end - 1
    const before = text.slice(0, closing).replace(/[ \t]*$/, '')
    return `${before}${before.endsWith(',') ? '' : ','}\n${indent}${property} ${text.slice(closing)}`
  }
  const withComma = comma ? text.slice(0, at) : `${text.slice(0, last.getEnd())},${text.slice(last.getEnd(), at)}`
  return `${withComma}\n${indent}${property},${text.slice(at)}`
}

function typeIn(source: ts.SourceFile, name: string): ts.TypeLiteralNode | undefined {
  const alias = source.statements.find((statement): statement is ts.TypeAliasDeclaration => ts.isTypeAliasDeclaration(statement) && statement.name.text === name)
  return alias && ts.isTypeLiteralNode(alias.type) ? alias.type : undefined
}

/** `text` with a member added at the end of a type, on its line, `{ a: A, b: B }`, or on one of its own, as the type is written. */
function withMember(text: string, source: ts.SourceFile, type: ts.TypeLiteralNode, member: string): string {
  const [start, end] = [type.getStart(source), type.getEnd()]
  const last = type.members.at(-1)
  if (!text.slice(start, end).includes('\n')) {
    const members = [...type.members.map(each => each.getText(source).replace(/[,;]$/, '')), member]
    return fitted(text, start, end, `{ ${members.join(', ')} }`, indent => block('{', members, '}', indent, ''))
  }
  const indent = indentAt(text, start)
  if (!last) return `${text.slice(0, end - 1).trimEnd()}\n${indent}  ${member}\n${indent}${text.slice(end - 1)}`
  return spliced(text, last.getEnd(), last.getEnd(), `\n${indent}  ${member}${/[,;]$/.exec(last.getText(source))?.[0] ?? ''}`)
}

/** Adds a member to a type, `type X = { … }`, with its imports; a key it has already is left alone. */
export async function addTypeProperty(change: AddTypePropertyChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, key, value, imports } = change
  const text = await files.read(path)
  const source = ts.createSourceFile(path, text ?? '', ts.ScriptTarget.Latest, true)
  const type = typeIn(source, change.type)
  if (text === null || !type) return notAsWritten(`${path} has no type ${change.type} = { … }, so newt did not change it: add ${key}: ${value} to it`)
  if (type.members.some(each => nameOf(each) === key)) return UP_TO_DATE
  await files.write(path, addedImports(withMember(text, source, type, `${key}: ${value}`), imports))
  return UPDATED
}

function returnedList(source: ts.SourceFile, name: string): ts.ArrayLiteralExpression | undefined {
  const declared = source.statements.find((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) && statement.name?.text === name)
  const returned = declared?.body?.statements.findLast(ts.isReturnStatement)?.expression
  return returned && ts.isArrayLiteralExpression(returned) ? returned : undefined
}

/** Adds an item at the end of the list a function returns, `return [sales]`, on its line or on lines of their own once it passes 80 characters; one it has already is left alone. */
export async function addReturnedItem(change: AddReturnedItemChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, item } = change
  const text = await files.read(path)
  const source = ts.createSourceFile(path, text ?? '', ts.ScriptTarget.Latest, true)
  const list = returnedList(source, change.function)
  if (text === null || !list) return notAsWritten(`${path} has no function ${change.function} that returns a list, so newt did not change it: add ${item} to the list it returns`)
  const items = list.elements.map(each => each.getText(source))
  if (items.includes(item)) return UP_TO_DATE
  const all = [...items, item]
  const [start, end] = [list.getStart(source), list.getEnd()]
  await files.write(path, fitted(text, start, end, `[${all.join(', ')}]`, indent => block('[', all, ']', indent, ','), text.slice(start, end).includes('\n')))
  return UPDATED
}
