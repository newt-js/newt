import type { FileChange } from '../changes/apply-change/apply-change'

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
