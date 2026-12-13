import { mkdtempSync }            from 'node:fs'
import { realpathSync }           from 'node:fs'
import { mkdir }                  from 'node:fs/promises'
import { rm }                     from 'node:fs/promises'
import { symlink }                from 'node:fs/promises'
import { tmpdir }                 from 'node:os'
import { dirname }                from 'node:path'
import { join }                   from 'node:path'
// --------------------------------------------------------
import type { VirtualFiles }      from '../changes/virtual-files/virtual-files'
import { virtualFiles }           from '../changes/virtual-files/virtual-files'
import { ADD_CONTEXT }            from '../commands/add-context/add-context'
import { ADD_MODULE }             from '../commands/add-module/add-module'
import type { Command }           from '../commands/command'
import { INIT }                   from '../commands/init/init'
import { runCommand }             from '../run/run'
import { BUN_INIT_INDEX_TS }      from '../templates/backend/bun-init/bun-init'
import { BUN_INIT_TSCONFIG_JSON } from '../templates/backend/bun-init/bun-init'

/** Runs a command in `cwd`, as a terminal that never asks. */
export const run = (command: Command, args: string[], cwd: string) => runCommand(command, args, { cwd, ask: null })

/** A new empty folder, in the tests' temporary one, by its real path. */
export const emptyFolder = () => realpathSync(mkdtempSync(join(tmpdir(), 'newt-cli-')))

/** Runs the command in a new empty folder, in the tests' temporary one, and returns that folder. */
export async function generate(command: Command, args: string[] = []): Promise<string> {
  const folder = emptyFolder()
  const output = await run(command, args, folder)
  if (output.code !== 0) throw new Error(output.text)
  return folder
}

/** Virtual files that write to disk as soon as they are written, for testing one change at a time. */
export function diskFiles(cwd: string): VirtualFiles {
  const files = virtualFiles(cwd)
  return {
    ...files,
    async write(path, content) {
      await files.write(path, content)
      await Bun.write(join(cwd, path), content)
    },
    async remove(path) {
      await files.remove(path)
      await rm(join(cwd, path), { force: true })
    },
  }
}

export const ORDER_MODULE = 'src/contexts/sales/modules/order'

/** A backend with a context, sales, and a module of it, order, as newt writes them. */
export async function moduleProject(): Promise<string> {
  const backend = join(await generate(INIT, ['shop']), 'shop')
  for (const [command, args] of [[ADD_CONTEXT, ['sales']], [ADD_MODULE, ['sales/order']]] as const) {
    const output = await run(command, [...args], backend)
    if (output.code !== 0) throw new Error(output.text)
  }
  return backend
}

export const UTILS_INDEX_TS = 'export const sum = (a: number, b: number) => a + b\n'

/** A monorepo newt did not make: its root with workspaces, and a package of its own in packages/utils. */
export async function monorepoProject(workspaces: unknown = ['packages/*']): Promise<string> {
  const root = emptyFolder()
  await Bun.write(join(root, 'package.json'), `${JSON.stringify({ name: 'acme', private: true, workspaces }, null, 2)}\n`)
  await Bun.write(join(root, 'packages/utils/package.json'), `${JSON.stringify({ name: 'utils', type: 'module' }, null, 2)}\n`)
  await Bun.write(join(root, 'packages/utils/index.ts'), UTILS_INDEX_TS)
  return root
}

const BUN_INIT_FILES: Record<string, string> = {
  'package.json': `${JSON.stringify({
    name: 'shop',
    module: 'index.ts',
    type: 'module',
    private: true,
    scripts: { typecheck: 'bun check' },
    devDependencies: { '@types/bun': 'latest' },
    peerDependencies: { typescript: '^7' },
  }, null, 2)}\n`,
  'tsconfig.json': BUN_INIT_TSCONFIG_JSON,
  'index.ts': BUN_INIT_INDEX_TS,
  '.gitignore': '# dependencies (bun install)\nnode_modules\n\n# dotenv environment variable files\n.env\n.env.local\n',
  'CLAUDE.md': 'Default to using Bun instead of Node.js.\n\n- Use `bun test` instead of `jest` or `vitest`\n',
  'README.md': '# shop\n\nTo run:\n\n```bash\nbun run index.ts\n```\n',
}

/** Writes into `folder` what `bun init` leaves, as Bun 1.4.4 writes it, but its lockfile and node_modules. */
export async function writeBunInitProject(folder: string, changes: Record<string, string> = {}): Promise<void> {
  for (const [path, content] of Object.entries({ ...BUN_INIT_FILES, ...changes })) {
    await Bun.write(join(folder, path), content)
  }
}

const isFree = (port: number) => {
  try {
    Bun.serve({ port, fetch: () => new Response() }).stop(true)
    return true
  } catch {
    return false
  }
}

/** A port that is free, with each of `others` past it free too: 4310 and 4320 for [10]. */
export function freePorts(others: number[] = []): number {
  for (;;) {
    const port = 20_000 + Math.floor(Math.random() * 40_000)
    if ([0, ...others].every(step => isFree(port + step))) return port
  }
}

const CLI = join(import.meta.dir, '../..')
const CLI_MODULES = join(CLI, 'node_modules')

/** Links the generated project's dependencies to the ones this package has, instead of installing them. */
export async function linkDependencies(folder: string): Promise<void> {
  const manifest = await Bun.file(join(folder, 'package.json')).json() as { dependencies?: Record<string, string>, devDependencies?: Record<string, string> }
  const names = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })
  for (const name of names) {
    const source = name === '@newt-js/cli' ? CLI : join(CLI_MODULES, name)
    const target = join(folder, 'node_modules', name)
    if (!await Bun.file(join(source, 'package.json')).exists()) {
      throw new Error(`The generated code depends on ${name}: add it to the devDependencies of @newt-js/cli`)
    }
    if (await Bun.file(join(target, 'package.json')).exists()) continue
    await mkdir(dirname(target), { recursive: true })
    await symlink(source, target)
  }
  // The bins its scripts run, as bun install links them.
  const eslint = join(folder, 'node_modules/.bin/eslint')
  if (names.includes('eslint') && !await Bun.file(eslint).exists()) {
    await mkdir(dirname(eslint), { recursive: true })
    await symlink(join(CLI_MODULES, 'eslint/bin/eslint.js'), eslint)
  }
}

/** Its own scripts, as its owner runs them. */
const STEPS = {
  lint: ['run', 'lint'],
  typecheck: ['run', 'typecheck'],
  tests: ['test'],
}

/** Runs newt's lint, the type check and the tests of a generated project, as its owner would: what failed, with its output. */
export async function checkGenerated(folder: string, { tests = true, lint = true } = {}): Promise<string[]> {
  await linkDependencies(folder)
  const failures: string[] = []
  for (const [step, args] of Object.entries(STEPS)) {
    if ((step === 'tests' && !tests) || (step === 'lint' && !lint)) continue
    const child = Bun.spawn([process.execPath, ...args], { cwd: folder, stdout: 'pipe', stderr: 'pipe' })
    const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
    if (code !== 0) failures.push(`${step} failed:\n${stdout}${stderr}`)
  }
  return failures
}

/** A new temporary folder with a file at `path`, or with nothing when `content` is null. */
export async function folderWith(path: string, content: string | null): Promise<string> {
  const cwd = emptyFolder()
  if (content !== null) await Bun.write(join(cwd, path), content)
  return cwd
}
