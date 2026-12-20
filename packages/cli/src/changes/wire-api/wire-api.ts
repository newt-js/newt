import { default as ts }      from 'typescript'
// --------------------------------------------------------
import { addedImports }       from '../added-imports/added-imports'
import { CREATED }            from '../change-outcome'
import type { ChangeOutcome } from '../change-outcome'
import { UPDATED }            from '../change-outcome'
import { UP_TO_DATE }         from '../change-outcome'
import { notAsWritten }       from '../change-outcome'
import { addReturnedItem }    from '../code-changes/code-changes'
import { nameOf }             from '../code-changes/code-changes'
import type { TextEdit }      from '../text-edits'
import { appliedEdits }       from '../text-edits'
import { block }              from '../text-edits'
import type { VirtualFiles }  from '../virtual-files/virtual-files'

export type WireApiChange = { action: 'wire-api', path: string, context: string, function: string, apiType: string, name: string, type: string, imports: string[] }

const contextApi = ({ context, function: name, apiType }: WireApiChange) => `export function ${name}({}: {
}) {
  return []
}

export type ${apiType} = ReturnType<typeof ${name}>
`

type Head = { binding: ts.ObjectBindingPattern, type: ts.TypeLiteralNode }

function headIn(source: ts.SourceFile, name: string): Head | undefined {
  const declared = source.statements.find((each): each is ts.FunctionDeclaration => ts.isFunctionDeclaration(each) && each.name?.text === name)
  const [first] = declared?.parameters ?? []
  if (!first || !ts.isObjectBindingPattern(first.name) || !first.type || !ts.isTypeLiteralNode(first.type)) return undefined
  return { binding: first.name, type: first.type }
}

function bindingEdit(text: string, binding: ts.ObjectBindingPattern, name: string): TextEdit {
  const [from, to] = [binding.getStart(), binding.getEnd()]
  const names = [...binding.elements.map(each => each.getText()), name]
  const one = `{ ${names.join(', ')} }`
  const start = text.lastIndexOf('\n', from - 1) + 1
  const line = `${text.slice(start, from)}${one}${text.slice(to, text.indexOf('\n', to))}`
  const fits = !text.slice(from, to).includes('\n') && line.length <= 80
  return { from, to, text: fits ? one : block('{', names, '}', '', ',') }
}

function memberEdit(text: string, type: ts.TypeLiteralNode, member: string): TextEdit {
  const close = type.getEnd() - 1
  const at = text.lastIndexOf('\n', close - 1) + 1
  return { from: at, text: `  ${member},\n` }
}

export async function wireApi(change: WireApiChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, function: fn, name, type, imports } = change
  const existing = await files.read(path)
  const text = existing ?? contextApi(change)
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const head = headIn(source, fn)
  if (!head) {
    return notAsWritten(`${path} is not as newt wrote it, so newt did not change it: add ${[...imports, `${name} to what ${fn} takes, ${name}: ${type} to their type, and ...${name}.api.endpoints to the list it returns`].join('; ')}`)
  }
  const edits: TextEdit[] = [
    ...head.binding.elements.some(each => each.name.getText() === name) ? [] : [bindingEdit(text, head.binding, name)],
    ...head.type.members.some(each => nameOf(each) === name) ? [] : [memberEdit(text, head.type, `${name}: ${type}`)],
  ]
  const wired = addedImports(appliedEdits(text, edits), imports)
  if (wired !== existing) await files.write(path, wired)
  const returned = await addReturnedItem({ action: 'add-returned-item', path, function: fn, item: `...${name}.api.endpoints` }, files)
  if (returned.failed) return returned
  if (existing === null) return CREATED
  return wired === existing && returned.status === 'skipped' ? UP_TO_DATE : UPDATED
}
