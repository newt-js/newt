import { default as ts }      from 'typescript'
// --------------------------------------------------------
import { addedImports }       from '../added-imports/added-imports'
import { endOfLine }          from '../added-imports/added-imports'
import type { ChangeOutcome } from '../change-outcome'
import { UPDATED }            from '../change-outcome'
import { UP_TO_DATE }         from '../change-outcome'
import { notAsWritten }       from '../change-outcome'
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

/** Adds a member at the end of a class, with its imports; one the class has already is left alone. */
export async function addClassMember(change: AddClassMemberChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, className, name, member, imports } = change
  const text = await files.read(path)
  const source = ts.createSourceFile(path, text ?? '', ts.ScriptTarget.Latest, true)
  const found = source.statements.find((statement): statement is ts.ClassDeclaration => ts.isClassDeclaration(statement) && statement.name?.text === className)
  if (text === null || !found) {
    return notAsWritten(`${path} has no class ${className}, so newt did not change it: add to it\n${member}${imports.length > 0 ? `\nwith\n${imports.join('\n')}` : ''}`)
  }
  if (found.members.some(each => nameOf(each) === name)) return UP_TO_DATE
  const close = found.getEnd() - 1
  const before = text.slice(0, close).replace(/\s*$/, '')
  const edited = `${before}\n\n${member.replace(/\n*$/, '')}\n${text.slice(close)}`
  await files.write(path, addedImports(edited, imports))
  return UPDATED
}

type Found = { call: ts.CallExpression, object: ts.ObjectLiteralExpression | undefined }

function callIn(source: ts.SourceFile, call: string, argument: number): Found | undefined {
  let found: Found | undefined
  const visit = (node: ts.Node) => {
    if (found) return
    if (ts.isCallExpression(node) && node.expression.getText(source) === call) {
      const object = node.arguments[argument]
      if (!object || ts.isObjectLiteralExpression(object)) found = { call: node, object }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** The object a field of a class starts as: `readonly events = { … }`. */
function fieldIn(source: ts.SourceFile, field: string): ts.ObjectLiteralExpression | undefined {
  let found: ts.ObjectLiteralExpression | undefined
  const visit = (node: ts.Node) => {
    if (found) return
    if (ts.isPropertyDeclaration(node) && node.name.getText(source) === field && node.initializer && ts.isObjectLiteralExpression(node.initializer)) found = node.initializer
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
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
    if (object.properties.some(each => nameOf(each) === key)) {
      return UP_TO_DATE
    }
    await files.write(path, addedImports(withProperty(text, source, object, property), imports))
    return UPDATED
  }
  const { call, argument, createArgument } = change
  const found = callIn(source, call, argument)
  const object = found?.object
  const creatable = found && !object && createArgument && found.call.arguments.length === argument
  if (text === null || (!object && !creatable)) return notAsWritten(`${path} calls no ${call} with an object, so newt did not change it: add ${key}: ${value} to it`)
  if (object?.properties.some(each => nameOf(each) === key)) {
    return UP_TO_DATE
  }
  const last = found!.call.arguments.at(-1)
  const at = last ? last.getEnd() : found!.call.getEnd() - 1
  const indent = /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', at) + 1))![0]
  const created = `{\n${indent}  ${property},\n${indent}}`
  const edited = object ? withProperty(text, source, object, property) : `${text.slice(0, at)}${last ? ', ' : ''}${created}${text.slice(at)}`
  await files.write(path, addedImports(edited, imports))
  return UPDATED
}

/** `text` with the object on one line, `{ a, b }`, or on lines of its own when that line would pass 80 characters. */
function inline(text: string, start: number, end: number, properties: string[]): string {
  const one = `${text.slice(0, start)}{ ${properties.join(', ')} }${text.slice(end)}`
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const lineEnd = one.indexOf('\n', start)
  if ((lineEnd === -1 ? one.length : lineEnd) - lineStart <= 80) return one
  const indent = /^[ \t]*/.exec(text.slice(lineStart))![0]
  const lines = properties.map(each => `${indent}  ${each},\n`).join('')
  return `${text.slice(0, start)}{\n${lines}${indent}}${text.slice(end)}`
}

/** `text` with a property added at the end of an object, on its line or on one of its own, as the object is written. */
function withProperty(text: string, source: ts.SourceFile, object: ts.ObjectLiteralExpression, property: string): string {
  const start = object.getStart(source)
  const multiline = text.slice(start, object.getEnd()).includes('\n')
  const last = object.properties.at(-1)
  if (!last) {
    if (!multiline) return inline(text, start, object.getEnd(), [property])
    const indent = /([ \t]*)\}$/.exec(text.slice(0, object.getEnd()))?.[1] ?? ''
    return `${text.slice(0, start)}{\n${indent}  ${property},\n${indent}}${text.slice(object.getEnd())}`
  }
  if (!multiline) {
    const properties = object.properties.map(each => each.getText(source))
    return inline(text, start, object.getEnd(), [...properties, property])
  }
  const indent = /([ \t]*)$/.exec(text.slice(0, last.getStart(source)))?.[1] ?? ''
  const { at, comma } = endOfLine(text, last.getEnd())
  if (text[at] !== '\n') {
    // The object closes on its last property's line: the new one goes before the close, as the last.
    const closing = object.getEnd() - 1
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
  const start = type.getStart(source)
  const end = type.getEnd()
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const indent = /^[ \t]*/.exec(text.slice(lineStart))![0]
  const multiline = text.slice(start, end).includes('\n')
  const last = type.members.at(-1)
  if (multiline) {
    const separator = last ? /[,;]$/.exec(last.getText(source))?.[0] ?? '' : ''
    const at = last ? last.getEnd() : end - 1
    if (!last) return `${text.slice(0, at).replace(/\s*$/, '')}\n${indent}  ${member}\n${indent}${text.slice(at)}`
    return `${text.slice(0, at)}\n${indent}  ${member}${separator}${text.slice(at)}`
  }
  const members = [...type.members.map(each => each.getText(source).replace(/[,;]$/, '')), member]
  const one = `${text.slice(0, start)}{ ${members.join(', ')} }${text.slice(end)}`
  const lineEnd = one.indexOf('\n', start)
  if ((lineEnd === -1 ? one.length : lineEnd) - lineStart <= 80) return one
  return `${text.slice(0, start)}{\n${members.map(each => `${indent}  ${each}\n`).join('')}${indent}}${text.slice(end)}`
}

/** Adds a member to a type, `type X = { … }`, with its imports; a key it has already is left alone. */
export async function addTypeProperty(change: AddTypePropertyChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, key, value, imports } = change
  const text = await files.read(path)
  const source = ts.createSourceFile(path, text ?? '', ts.ScriptTarget.Latest, true)
  const type = typeIn(source, change.type)
  if (text === null || !type) return notAsWritten(`${path} has no type ${change.type} = { … }, so newt did not change it: add ${key}: ${value} to it`)
  if (type.members.some(each => nameOf(each) === key)) {
    return UP_TO_DATE
  }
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
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const indent = /^[ \t]*/.exec(text.slice(lineStart))![0]
  const one = `${text.slice(0, start)}[${all.join(', ')}]${text.slice(end)}`
  const lineEnd = one.indexOf('\n', start)
  const multiline = text.slice(start, end).includes('\n')
  const fits = !multiline && (lineEnd === -1 ? one.length : lineEnd) - lineStart <= 80
  const edited = fits ? one : `${text.slice(0, start)}[\n${all.map(each => `${indent}  ${each},\n`).join('')}${indent}]${text.slice(end)}`
  await files.write(path, edited)
  return UPDATED
}
