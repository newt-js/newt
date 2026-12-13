import { join }                        from 'node:path'
import type { ParseArgsOptionsConfig } from 'node:util'
import { parseArgs }                   from 'node:util'
// --------------------------------------------------------
import { applyResult }                 from '../changes/apply-change/apply-change'
import type { FileReport }             from '../changes/change-outcome'
import type { Report }                 from '../changes/change-outcome'
import type { Ask }                    from '../commands/command'
import type { Command }                from '../commands/command'
import type { CommandContext }         from '../commands/command'
import type { Option }                 from '../commands/command'
import type { OptionValues }           from '../commands/command'
import type { Options }                from '../commands/command'
import type { Output }                 from '../commands/command'
import { CommandError }                from '../commands/command-error/command-error'

const HELP_OPTION: Option = { type: 'boolean', short: 'h', description: 'Show this help' }

const JSON_OPTION: Option = { type: 'boolean', description: 'Print the result as JSON' }

const NEWT_OPTIONS: Options = { help: HELP_OPTION, version: { type: 'boolean', short: 'v', description: 'Show the version' }, json: JSON_OPTION }

const COMMAND_OPTIONS: Options = { 'dry-run': { type: 'boolean', description: 'Show what would change, writing nothing' }, 'json': JSON_OPTION, 'help': HELP_OPTION }

/** Flags every command takes, which may come before its name too: newt --json add module … */
const BEFORE_COMMAND = new Set(['--json', '--dry-run'])

/** What --json prints, for agents. */
const JSON_SHAPE = 'With --json, a command prints { dryRun, files: [{ path, status, note? }], warnings, nextSteps },\nor { error } with exit code 1; paths are from where it runs.'

const MANIFEST = join(import.meta.dir, '../../package.json')

const DONE = { created: 'created', updated: 'updated', removed: 'removed', skipped: 'skipped' }

const PLANNED = { created: 'will create', updated: 'will update', removed: 'will remove', skipped: 'will skip' }

/** Asks in the terminal; an empty answer takes the suggested one, and the end of input (Ctrl-D) cancels the command. */
export const terminalAsk: Ask = async (question, suggested) => {
  const answer = prompt(`${question} (${suggested})`)
  if (answer === null) throw new CommandError('Cancelled: newt wrote nothing')
  return answer.trim() || suggested
}

async function version(): Promise<string> {
  const { version } = await Bun.file(MANIFEST).json() as { version: string }
  return version
}

function columns(rows: [string, string][]): string[] {
  const width = Math.max(0, ...rows.map(([left]) => left.length))
  return rows.map(([left, right]) => `  ${left.padEnd(width)}  ${right}`)
}

function optionsHelp(options: Options): string[] {
  return columns(Object.entries(options).map(([name, option]) => {
    const short = option.short ? `-${option.short}, ` : '    '
    const value = option.type === 'string' ? ` <${option.value ?? 'value'}>` : ''
    return [`${short}--${name}${value}`, option.description]
  }))
}

/** With a family, such as add, the help of the commands that start with it. */
async function newtHelp(commands: Command[], family?: string): Promise<string> {
  const sorted = commands.toSorted((a, b) => a.name.localeCompare(b.name))
  const listed = sorted.length === 0 ? [] : [
    '',
    'Commands:',
    ...columns(sorted.map(command => [[command.name, command.args].filter(Boolean).join(' '), command.summary])),
  ]
  const footer = sorted.length === 0 ? [] : ['', "Run newt <command> --help to see a command's options.", '', JSON_SHAPE]
  return [
    `newt ${await version()}`,
    '',
    `Usage: newt ${family ? `${family} <command>` : '<command>'} [options]`,
    ...listed,
    '',
    'Options:',
    ...optionsHelp(NEWT_OPTIONS),
    ...footer,
  ].join('\n')
}

function humanReport(report: Report): string {
  const fileLine = (file: FileReport): [string, string] => [(report.dryRun ? PLANNED : DONE)[file.status], file.note ? `${file.path} (${file.note})` : file.path]
  const section = (title: string, items: string[]) => items.length === 0 ? [] : [title, ...items.map(item => `  ${item}`)]
  const nothingToDo = report.files.length === 0 && report.warnings.length === 0
  return [
    report.dryRun ? ['Dry run: nothing was written.'] : [],
    nothingToDo ? ['Nothing to do.'] : columns(report.files.map(fileLine)),
    section('Warnings:', report.warnings),
    section('Next steps:', report.nextSteps),
  ]
    .filter(each => each.length > 0)
    .map(each => each.join('\n'))
    .join('\n\n')
}

const parseArgsOptions = (options: Options): ParseArgsOptionsConfig =>
  Object.fromEntries(Object.entries(options).map(([name, { type, short }]) => [name, short ? { type, short } : { type }]))

const failure = (message: string, json: boolean): Output => ({ code: 1, text: json ? JSON.stringify({ error: message }, null, 2) : message, json })

/** Runs a command with what follows its name, and makes its changes: its help with --help, what it would do with --dry-run, as JSON with --json. */
export async function runCommand(command: Command, args: string[], { cwd, ask }: CommandContext): Promise<Output> {
  const json = args.includes('--json')
  let parsed
  try {
    parsed = parseArgs({ args, allowPositionals: true, strict: true, options: parseArgsOptions({ ...command.options, ...COMMAND_OPTIONS }) })
  } catch (error) {
    return failure(`${(error as Error).message}\nRun newt ${command.name} --help.`, json)
  }
  const { 'help': help, 'json': _json, 'dry-run': dryRun, ...options } = parsed.values
  const twice = Object.keys(parsed.values).find(name => args.filter(arg => arg === `--${name}` || arg.startsWith(`--${name}=`)).length > 1)
  if (twice) return failure(`--${twice} is given twice: give it once`, json)
  if (help) {
    const usage = `Usage: newt ${[command.name, command.args, '[options]'].filter(Boolean).join(' ')}`
    return { code: 0, text: [usage, '', command.summary, '', 'Options:', ...optionsHelp({ ...command.options, ...COMMAND_OPTIONS })].join('\n') }
  }
  if (!command.args && parsed.positionals.length > 0) {
    return failure(`newt ${command.name} takes no arguments, and was given ${parsed.positionals.join(' ')}.\nRun newt ${command.name} --help.`, json)
  }
  try {
    const result = await command.run({ args: parsed.positionals, options: options as OptionValues<Options>, cwd, ask: json ? null : ask })
    const report = await applyResult(result, cwd, dryRun === true)
    return { code: 0, text: json ? JSON.stringify(report, null, 2) : humanReport(report), json }
  } catch (error) {
    if (error instanceof CommandError) return failure(error.message, json)
    return failure(`newt ${command.name} failed: ${(error as Error).message ?? String(error)}`, json)
  }
}

/** Runs newt with its arguments: the command they name, the one of most words, or else newt's help or its version. */
export async function run(args: string[], { commands, ...context }: CommandContext & { commands: Command[] }): Promise<Output> {
  const first = args.findIndex(arg => !BEFORE_COMMAND.has(arg))
  const leading = first === -1 ? args : args.slice(0, first)
  const rest = args.slice(leading.length)
  const firstFlag = rest.findIndex(arg => arg.startsWith('-'))
  const words = firstFlag === -1 ? rest : rest.slice(0, firstFlag)
  const nameWords = (command: Command) => command.name.split(' ')
  const found = commands
    .filter(command => nameWords(command).every((word, at) => words[at] === word))
    .toSorted((a, b) => nameWords(b).length - nameWords(a).length)[0]
  if (found) return runCommand(found, [...rest.slice(nameWords(found).length), ...leading], context)
  const json = args.includes('--json')
  let parsed
  try {
    parsed = parseArgs({ args, allowPositionals: true, strict: true, options: parseArgsOptions(NEWT_OPTIONS) })
  } catch (error) {
    return failure(`${(error as Error).message}\nRun newt --help.`, json)
  }
  const { values, positionals } = parsed
  if (values.version) {
    return json ? { code: 0, text: JSON.stringify({ version: await version() }, null, 2), json } : { code: 0, text: await version() }
  }
  const [command, what] = positionals
  const family = commands.filter(each => each.name.startsWith(`${command} `))
  if (values.help || command === undefined) {
    const help = family.length > 0 && what === undefined ? await newtHelp(family, command) : await newtHelp(commands)
    return json ? { code: 0, text: JSON.stringify({ help }, null, 2), json } : { code: 0, text: help }
  }
  if (family.length > 0) {
    const names = family.map(each => `newt ${each.name}`).join(', ')
    return failure(`${what === undefined ? `newt ${command} takes what to ${command}` : `Unknown command '${command} ${what}'`}: ${names}. Run newt --help.`, json)
  }
  return failure(`Unknown command '${command}'. Run newt --help.`, json)
}
