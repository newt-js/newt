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

/**
 * A module's endpoints in its context's API, `<ctx>.api.ts`: `function`, the context's api function (`salesApi`),
 * `apiType` the type it gives (`SalesApi`), `context` its folder; `name` and `type`, the module's.
 */
export type WireApiChange = { action: 'wire-api', path: string, context: string, function: string, apiType: string, name: string, type: string, imports: string[] }

/** A context's API before its first module: the function newt adds each module to. */
const contextApi = ({ context, function: name, apiType }: WireApiChange) => `/** ${context}'s API: the endpoints of each of its modules, which its router mounts and its apps call by its type. */
export function ${name}({}: {
}) {
  return []
}

/** What ${context}'s apps call, by its type alone: \`apiClient<${apiType}>(siteOfPage().api)\`. */
export type ${apiType} = ReturnType<typeof ${name}>
`

type Head = { binding: ts.ObjectBindingPattern, type: ts.TypeLiteralNode }

/** The modules the api function takes, `({ order }: { order: Order_Module })`. */
function headIn(source: ts.SourceFile, name: string): Head | undefined {
  const declared = source.statements.find((each): each is ts.FunctionDeclaration => ts.isFunctionDeclaration(each) && each.name?.text === name)
  const [first] = declared?.parameters ?? []
  if (!first || !ts.isObjectBindingPattern(first.name) || !first.type || !ts.isTypeLiteralNode(first.type)) return undefined
  return { binding: first.name, type: first.type }
}

/** `{ a, name }`, on the line of the head while it fits in 80 columns, else one name on each line. */
function bindingEdit(text: string, binding: ts.ObjectBindingPattern, name: string): TextEdit {
  const [from, to] = [binding.getStart(), binding.getEnd()]
  const names = [...binding.elements.map(each => each.getText()), name]
  const one = `{ ${names.join(', ')} }`
  const start = text.lastIndexOf('\n', from - 1) + 1
  const line = `${text.slice(start, from)}${one}${text.slice(to, text.indexOf('\n', to))}`
  const fits = !text.slice(from, to).includes('\n') && line.length <= 80
  return { from, to, text: fits ? one : block('{', names, '}', '', ',') }
}

/** `name: Type,` on a line of its own, before the type closes. */
function memberEdit(text: string, type: ts.TypeLiteralNode, member: string): TextEdit {
  const close = type.getEnd() - 1
  const at = text.lastIndexOf('\n', close - 1) + 1
  return { from: at, text: `  ${member},\n` }
}

/**
 * Adds a module's endpoints to its context's API: its name to what the api function takes, its type to their type,
 * and `...name.api.endpoints` to what it gives; the file is made with the first one.
 */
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
