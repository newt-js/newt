import { basename }                from 'node:path'
import { dirname }                 from 'node:path'
import { join }                    from 'node:path'
import { relative }                from 'node:path'
import { resolve }                 from 'node:path'
import { sep }                     from 'node:path'
// --------------------------------------------------------
import { checkedName }             from '../../names/names'
import { envValues }               from '../../project/env-values/env-values'
import type { WorkspaceRoot }      from '../../project/find-workspace-root/find-workspace-root'
import { findWorkspaceRoot }       from '../../project/find-workspace-root/find-workspace-root'
import { isBackend }               from '../../project/is-backend/is-backend'
import { workspaceFolders }        from '../../project/workspace-folders/workspace-folders'
import { workspaceTakes }          from '../../project/workspace-takes/workspace-takes'
import { backendTemplate }         from '../../templates/backend/backend-template/backend-template'
import { rootDependencies }        from '../../templates/monorepo/files/root-package-json'
import { workspacePattern }        from '../../templates/monorepo/workspace-pattern/workspace-pattern'
import { templateVersions }        from '../../templates/template-versions/template-versions'
import { BACKEND_OPTIONS }         from '../backend-options'
import { DEFAULT_PORT }            from '../backend-options'
import { eslintWarnings }          from '../backend-options'
import { portOf }                  from '../backend-options'
import { storesOf }                from '../backend-options'
import { CommandError }            from '../command'
import type { CompleteJsonChange } from '../command'
import { defineCommand }           from '../command'

const PORT_STEP = 10

/** The port after the highest one in use, so backends added one after another never share one. */
function nextPort(used: Iterable<number>): number {
  const ports = [...used]
  return ports.length === 0 ? DEFAULT_PORT : Math.max(...ports) + PORT_STEP
}

const ENV_FILES = ['.env', '.env.local', '.env.example']

/** The ports the monorepo's workspaces serve on, by their .env, and which workspace has each. */
async function usedPorts(root: WorkspaceRoot): Promise<Map<number, string>> {
  const used = new Map<number, string>()
  for (const pattern of root.patterns) {
    for (const envFile of ENV_FILES) {
      for await (const path of new Bun.Glob(`${pattern.replace(/\/$/, '')}/${envFile}`).scan({ cwd: root.folder, dot: true })) {
        const port = Number(envValues(await Bun.file(join(root.folder, path)).text()).get('PORT'))
        if (Number.isInteger(port) && port > 0 && !used.has(port)) used.set(port, dirname(path))
      }
    }
  }
  return used
}

/** What the root's package.json needs so its workspaces take `folder`: a pattern for its parent, or nothing if one takes it. */
function workspacesChange(root: WorkspaceRoot, folder: string, cwd: string): CompleteJsonChange | null {
  const inRoot = relative(root.folder, folder)
  const taken = workspaceTakes(root.patterns, inRoot)
  if (taken === 'left out') {
    throw new CommandError(`The workspaces of package.json leave ${inRoot} out with a ! pattern: take it out to add the backend there`)
  }
  if (taken === 'taken') return null
  const patterns = [workspacePattern(inRoot)]
  return {
    action: 'complete-json',
    path: relative(cwd, join(root.folder, 'package.json')),
    values: { workspaces: root.shape === 'list' ? patterns : { packages: patterns } },
  }
}

export const ADD_BACKEND = defineCommand({
  name: 'add backend',
  summary: 'Adds a backend to this monorepo, in its own folder',
  args: '<folder>',
  options: BACKEND_OPTIONS,
  run: async ({ args, cwd, options }) => {
    const [given, ...rest] = args
    if (given === undefined || rest.length > 0) {
      throw new CommandError('newt add backend takes the folder of the backend, as in newt add backend apps/api')
    }
    const root = await findWorkspaceRoot(cwd)
    if (!root) {
      throw new CommandError('This is not a monorepo: no package.json with workspaces here or above. For a backend alone, newt init <name>')
    }
    const folder = resolve(cwd, given)
    if (relative(root.folder, folder).startsWith('..') || folder === root.folder) {
      throw new CommandError(`${given} is not inside the monorepo at ${root.folder}`)
    }
    if (relative(root.folder, folder).split(sep).includes('node_modules')) {
      throw new CommandError(`${given} is in node_modules, where bun install puts packages: put the backend in a folder of its own, as apps/api`)
    }
    const name = checkedName(basename(folder))
    if (await Bun.file(join(folder, 'package.json')).exists() && !await isBackend(folder)) {
      throw new CommandError(`${given} is a package already, and not a newt backend: put the backend in a folder of its own`)
    }
    const others = await workspaceFolders(root)
    const held = others.find(other => other.startsWith(`${folder}${sep}`))
    if (held) {
      throw new CommandError(`${given} holds the workspace ${relative(cwd, held)}: put the backend in a folder of its own beside it`)
    }
    for (const other of others) {
      if (other === folder) continue
      const manifest = await Bun.file(join(other, 'package.json')).json().catch(() => ({})) as { name?: unknown }
      if (manifest.name === name) {
        throw new CommandError(`${relative(cwd, other)} is named ${name} already, and two packages of a monorepo never share a name: put the backend in a folder of another name`)
      }
    }
    const workspaces = workspacesChange(root, folder, cwd)
    const used = await usedPorts(root)
    const port = options.port === undefined ? nextPort(used.keys()) : portOf(options.port)
    const sharing = used.get(port)
    const versions = await templateVersions()
    const backend = backendTemplate({ folder: relative(cwd, folder), name, port, stores: storesOf(options), versions, inMonorepo: true })
    return {
      changes: [...workspaces ? [workspaces] : [], { action: 'complete-json', path: relative(cwd, join(root.folder, 'package.json')), values: rootDependencies(versions) }, ...backend],
      warnings: [
        ...sharing === undefined ? [] : [`Port ${port} is also ${sharing}'s: give one of them another PORT in its .env, or a request may reach either`],
        ...await eslintWarnings(folder, relative(cwd, folder)),
      ],
      nextSteps: [...root.folder === cwd ? [] : [`cd ${relative(cwd, root.folder)}`], 'bun install', `cd ${relative(root.folder, folder)}`, 'bun run dev'],
    }
  },
})
