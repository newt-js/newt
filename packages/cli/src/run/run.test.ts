import { afterEach }     from 'bun:test'
import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
import { mkdtempSync }   from 'node:fs'
import { readdirSync }   from 'node:fs'
import { tmpdir }        from 'node:os'
import { join }          from 'node:path'
// --------------------------------------------------------
import { defineCommand } from '../commands/command'
import { ADD }           from '../testing/fake-commands'
import { ADD_BACKEND }   from '../testing/fake-commands'
import { BROKEN }        from '../testing/fake-commands'
import { INIT }          from '../testing/fake-commands'
import { run }           from './run'
import { runCommand }    from './run'
import { terminalAsk }   from './run'

const CONTEXT = { commands: [INIT, ADD_BACKEND], cwd: '/project', ask: null }

const { version } = await Bun.file(new URL('../../package.json', import.meta.url)).json() as { version: string }

const emptyFolder = () => mkdtempSync(join(tmpdir(), 'newt-cli-run-'))

const HELP = [
  `newt ${version}`,
  '',
  'Usage: newt <command> [options]',
  '',
  'Commands:',
  '  add backend <folder>  Adds a backend',
  '  init                  Sets up a project',
  '',
  'Options:',
  '  -h, --help     Show this help',
  '  -v, --version  Show the version',
  '      --json     Print the result as JSON',
  '',
  "Run newt <command> --help to see a command's options.",
  '',
  'With --json, a command prints { dryRun, files: [{ path, status, note? }], warnings, nextSteps },',
  'or { error } with exit code 1; paths are from where it runs.',
].join('\n')

describe('run', () => {
  test('without a command, or with --help or -h, it shows the help: the version, the commands sorted, the options', async () => {
    for (const args of [[], ['--help'], ['-h']]) {
      expect(await run(args, CONTEXT)).toEqual({ code: 0, text: HELP })
    }
  })

  test('without commands, the help lists none', async () => {
    const { text } = await run([], { ...CONTEXT, commands: [] })
    expect(text).toStartWith(`newt ${version}\n\nUsage: newt <command> [options]\n\nOptions:`)
    expect(text).not.toContain('Commands:')
  })

  test('--version and -v show the version', async () => {
    for (const flag of ['--version', '-v']) {
      expect(await run([flag], CONTEXT)).toEqual({ code: 0, text: version })
    }
  })

  test('a command in the list runs', async () => {
    expect(await run(['init'], CONTEXT)).toEqual({ code: 0, text: 'Nothing to do.', json: false })
  })

  test('a command runs in the given folder, with what follows its name', async () => {
    const cwd = emptyFolder()
    await run(['add', 'backend', 'api'], { ...CONTEXT, cwd })
    expect(await Bun.file(join(cwd, 'api/options.json')).exists()).toBe(true)
  })

  test('the command with the most words wins, and words after the first option are not part of its name', async () => {
    const context = { ...CONTEXT, commands: [ADD, ADD_BACKEND, INIT], cwd: emptyFolder() }
    expect((await run(['add', 'context'], context)).text).toStartWith('newt add takes no arguments, and was given context.')
    expect((await run(['add', '--x', 'backend'], context)).text).toEndWith('Run newt add --help.')
  })

  test('an unknown command fails and says how to get help', async () => {
    expect(await run(['nope'], CONTEXT)).toEqual({ code: 1, text: "Unknown command 'nope'. Run newt --help.", json: false })
  })

  test('with --json, an unknown command or option fails as JSON', async () => {
    expect(await run(['nope', '--json'], CONTEXT)).toEqual({ code: 1, text: JSON.stringify({ error: "Unknown command 'nope'. Run newt --help." }, null, 2), json: true })
    expect(await run(['--nope', '--json'], CONTEXT)).toMatchObject({ code: 1, json: true })
  })

  test('--json and --dry-run may come before the command', async () => {
    const cwd = emptyFolder()
    const output = await run(['--json', '--dry-run', 'add', 'backend', 'api'], { ...CONTEXT, cwd })
    expect(output).toMatchObject({ code: 0, json: true })
    expect((JSON.parse(output.text) as { dryRun: boolean }).dryRun).toBe(true)
    expect(await Bun.file(join(cwd, 'api/options.json')).exists()).toBe(false)
  })

  test('with --json, the version and the help are JSON too', async () => {
    expect(JSON.parse((await run(['--version', '--json'], CONTEXT)).text)).toEqual({ version })
    expect(JSON.parse((await run(['--help', '--json'], CONTEXT)).text)).toEqual({ help: HELP })
  })

  test('--help after the first word of commands shows the help of those commands', async () => {
    const help = (await run(['add', '--help'], CONTEXT)).text
    expect(help).toContain('Usage: newt add <command> [options]\n\nCommands:\n  add backend <folder>  Adds a backend\n')
    expect(help).not.toContain('init')
    expect(JSON.parse((await run(['add', '-h', '--json'], CONTEXT)).text)).toEqual({ help })
  })

  test('the first word of commands alone, or with one that is not, says which there are', async () => {
    expect((await run(['add'], CONTEXT)).text).toBe('newt add takes what to add: newt add backend. Run newt --help.')
    expect((await run(['add', 'modul', 'x/y'], CONTEXT)).text).toBe("Unknown command 'add modul': newt add backend. Run newt --help.")
  })

  test('an unknown option fails and says how to get help', async () => {
    const output = await run(['--nope'], CONTEXT)
    expect(output.code).toBe(1)
    expect(output.text).toEndWith('Run newt --help.')
  })
})

describe('runCommand', () => {
  test('runs the command with its arguments and options, in the folder, applies its result and says what it did', async () => {
    const cwd = emptyFolder()
    const output = await runCommand(ADD_BACKEND, ['api', '--db', 'postgres', '--install'], { cwd, ask: null })
    expect(output).toEqual({ code: 0, text: '  created  api/options.json\n\nWarnings:\n  Nothing to install yet\n\nNext steps:\n  cd api', json: false })
    expect(await Bun.file(join(cwd, 'api/options.json')).json()).toEqual({ db: 'postgres', install: true })
  })

  test('says what it skipped and why, and when there is nothing to do', async () => {
    const cwd = emptyFolder()
    await Bun.write(join(cwd, 'api/options.json'), '{}')
    expect((await runCommand(ADD_BACKEND, ['api'], { cwd, ask: null })).text).toBe('  skipped  api/options.json (already exists)\n\nNext steps:\n  cd api')
    expect((await runCommand(INIT, ['--dry-run'], { cwd, ask: null })).text).toBe('Dry run: nothing was written.\n\nNothing to do.')
  })

  test('refuses a flag given twice', async () => {
    expect(await runCommand(ADD_BACKEND, ['api', '--db', 'postgres', '--db=sqlite'], { cwd: emptyFolder(), ask: null })).toEqual({ code: 1, text: '--db is given twice: give it once', json: false })
  })

  test('--json prints the report as JSON', async () => {
    const output = await runCommand(ADD_BACKEND, ['api', '--json'], { cwd: emptyFolder(), ask: null })
    expect(JSON.parse(output.text)).toEqual({ dryRun: false, files: [{ path: 'api/options.json', status: 'created' }], warnings: [], nextSteps: ['cd api'] })
  })

  test('--dry-run writes nothing, and says what it would do', async () => {
    const cwd = emptyFolder()
    const output = await runCommand(ADD_BACKEND, ['api', '--dry-run'], { cwd, ask: null })
    expect(output.text).toBe('Dry run: nothing was written.\n\n  will create  api/options.json\n\nNext steps:\n  cd api')
    expect(readdirSync(cwd)).toEqual([])
  })

  test("--help and -h show the command's arguments, summary and options, the options of every command included", async () => {
    for (const flag of ['--help', '-h']) {
      expect(await runCommand(ADD_BACKEND, [flag], { cwd: emptyFolder(), ask: null })).toEqual({ code: 0, text: [
        'Usage: newt add backend <folder> [options]',
        '',
        'Adds a backend',
        '',
        'Options:',
        '      --db <adapter>  The database',
        '      --install       Install dependencies',
        '      --dry-run       Show what would change, writing nothing',
        '      --json          Print the result as JSON',
        '  -h, --help          Show this help',
      ].join('\n') })
    }
  })

  test('a command without options of its own still has the options of every command', async () => {
    expect((await runCommand(INIT, ['--help'], { cwd: emptyFolder(), ask: null })).text).toEndWith([
      'Options:',
      '      --dry-run  Show what would change, writing nothing',
      '      --json     Print the result as JSON',
      '  -h, --help     Show this help',
    ].join('\n'))
  })

  test("an unknown option fails and says how to get the command's help", async () => {
    const output = await runCommand(ADD_BACKEND, ['--nope'], { cwd: emptyFolder(), ask: null })
    expect(output.code).toBe(1)
    expect(output.text).toEndWith('Run newt add backend --help.')
  })

  test('a CommandError fails with its message, as text or as JSON', async () => {
    expect(await runCommand(BROKEN, [], { cwd: emptyFolder(), ask: null })).toEqual({ code: 1, text: 'It broke: fix it like this', json: false })
    const output = await runCommand(BROKEN, ['--json'], { cwd: emptyFolder(), ask: null })
    expect(output.code).toBe(1)
    expect(output.json).toBe(true)
    expect(JSON.parse(output.text)).toEqual({ error: 'It broke: fix it like this' })
  })

  test('with --json, an option it does not know fails as JSON too', async () => {
    const output = await runCommand(ADD_BACKEND, ['api', '--nope', '--json'], { cwd: emptyFolder(), ask: null })
    expect(output).toMatchObject({ code: 1, json: true })
    expect((JSON.parse(output.text) as { error: string }).error).toEndWith('Run newt add backend --help.')
  })

  test('any other error fails with its message, as JSON with --json', async () => {
    const crashing = defineCommand({ name: 'crash', summary: '', run: async () => { throw new Error('EACCES: permission denied') } })
    expect(await runCommand(crashing, [], { cwd: emptyFolder(), ask: null })).toEqual({ code: 1, text: 'newt crash failed: EACCES: permission denied', json: false })
    expect(JSON.parse((await runCommand(crashing, ['--json'], { cwd: emptyFolder(), ask: null })).text)).toEqual({ error: 'newt crash failed: EACCES: permission denied' })
  })
})

describe('terminalAsk', () => {
  const original = globalThis.prompt

  afterEach(() => {
    globalThis.prompt = original
  })

  test('an empty answer takes the suggested one', async () => {
    globalThis.prompt = () => ' '
    expect(await terminalAsk('Named?', 'my-app')).toBe('my-app')
  })

  test('the end of input cancels', async () => {
    globalThis.prompt = () => null
    await expect(terminalAsk('Named?', 'my-app')).rejects.toThrow('Cancelled: newt wrote nothing')
  })
})
