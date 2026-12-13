/** A failure the user can fix: newt prints its message, never a stack trace. */
export class CommandError extends Error {}

/** What a command answers; `json` when its text is JSON, which goes to stdout even when it fails. */
export type Output = { code: number, text: string, json?: boolean }

export type Option = { type: 'boolean' | 'string', description: string, short?: string, value?: string }

export type Options = Record<string, Option>

/** --backend, of the commands that work on a backend: which one, in a monorepo with several. */
export const BACKEND_OPTION = { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' } as const

export type OptionValues<O extends Options> = { [K in keyof O]?: O[K]['type'] extends 'boolean' ? boolean : string }

export type Ask = (question: string, suggested: string) => Promise<string>

export type CommandContext = { cwd: string, ask: Ask | null }

export type CommandInput<O extends Options> = CommandContext & { args: string[], options: OptionValues<O> }

export type CreateChange = { action: 'create', path: string, content: string, kept?: { needs: string[], warning: string } }

export type CompleteJsonChange = { action: 'complete-json', path: string, values: Record<string, unknown> }

export type EnsureLinesChange = { action: 'ensure-lines', path: string, lines: string[] }

/** A block of its own at the top of a file, between `<!-- name:start -->` and `<!-- name:end -->`; `rest` follows it in a new file. */
export type EnsureBlockChange = { action: 'ensure-block', path: string, name: string, block: string, rest: string }

export type RemoveUnchangedChange = { action: 'remove-unchanged', path: string, content: string, why: string }

export type RemoveJsonKeyChange = { action: 'remove-json-key', path: string, in?: string, key: string, value: unknown, whenMissing: string }

export type CompleteEnvChange = { action: 'complete-env', path: string, variables: Record<string, string> }

export type InsertLinesChange = { action: 'insert-lines', path: string, anchor: string, position: 'before' | 'after', lines: string[], imports: string[] }

export type ReplaceLineChange = { action: 'replace-line', path: string, line: string, with: string, imports: string[] }

export type WireModuleChange = { action: 'wire-module', path: string, className: string, name: string, type: string, declaration: string, imports: string[] }

export type OrderModulesChange = { action: 'order-modules', path: string }

export type AppendBlockChange = { action: 'append-block', path: string, block: string, imports: string[] }

export type AddClassMemberChange = { action: 'add-class-member', path: string, className: string, name: string, member: string, imports: string[] }

/** A property of an object: one a call is given (`M.initialize(base, { … })`), or the one a field starts as (`readonly events = { … }`). */
export type AddObjectPropertyChange = { action: 'add-object-property', path: string, key: string, value: string, imports: string[] }
  & ({ call: string, argument: number, createArgument?: boolean } | { field: string })

/** A property of a type, `type X = { … }`. */
export type AddTypePropertyChange = { action: 'add-type-property', path: string, type: string, key: string, value: string, imports: string[] }

/** An item of the list a function returns, `return [sales]`. */
export type AddReturnedItemChange = { action: 'add-returned-item', path: string, function: string, item: string }

/** A context another opens with, in a module's test: opened in memory before its context is initialized, and closed after it. */
export type UsedContext = { type: string, camel: string, folder: string, uses: string[] }

/** The contexts a module's test opens, in the order they are opened, and those its own context is initialized with. */
export type OpenUsedContextsChange = { action: 'open-used-contexts', path: string, context: string, opened: UsedContext[], uses: string[], imports: string[] }

export type FileChange =
  | CreateChange
  | CompleteJsonChange
  | EnsureLinesChange
  | EnsureBlockChange
  | RemoveUnchangedChange
  | RemoveJsonKeyChange
  | CompleteEnvChange
  | InsertLinesChange
  | ReplaceLineChange
  | AddClassMemberChange
  | AddObjectPropertyChange
  | AppendBlockChange
  | OrderModulesChange
  | WireModuleChange
  | AddTypePropertyChange
  | AddReturnedItemChange
  | OpenUsedContextsChange

export type CommandResult = { changes: FileChange[], warnings?: string[], nextSteps?: string[] }

export type Command<O extends Options = Options> = {
  name: string
  summary: string
  args?: string
  options?: O
  run(input: CommandInput<O>): Promise<CommandResult>
}

export function defineCommand<const O extends Options = Record<never, Option>>(command: Command<O>): Command<O> {
  return command
}
