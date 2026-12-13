import { constants }         from 'node:fs'
import { access }            from 'node:fs/promises'
import { lstat }             from 'node:fs/promises'
import { mkdir }             from 'node:fs/promises'
import { realpath }          from 'node:fs/promises'
import { rm }                from 'node:fs/promises'
import { stat }              from 'node:fs/promises'
import { basename }          from 'node:path'
import { dirname }           from 'node:path'
import { join }              from 'node:path'
import { relative }          from 'node:path'
import { sep }               from 'node:path'
// --------------------------------------------------------
import { CommandError }      from '../../commands/command-error/command-error'
import { findWorkspaceRoot } from '../../project/find-workspace-root/find-workspace-root'

/** Checks that every file can be written, then writes them; `dryRun` only checks. */
export async function writeFiles(cwd: string, changed: Map<string, string | null>, dryRun: boolean): Promise<void> {
  const written = [...changed].filter(([, content]) => content !== null).map(([path]) => path)
  const blocked = (await Promise.all(written.map(async path => await outsideProject(cwd, path) ?? await blockedPath(cwd, path))))
    .filter(why => why !== null)
  if (blocked.length > 0) throw new CommandError(`newt wrote nothing: ${blocked.join('; ')}`)
  if (dryRun) return
  for (const [path, content] of changed) {
    const at = join(cwd, path)
    if (content === null) await rm(at, { force: true })
    else {
      await mkdir(dirname(at), { recursive: true })
      await Bun.write(at, content)
    }
  }
}

const kindOf = async (path: string) => stat(path).then(found => found.isDirectory() ? 'folder' : 'file', () => null)

const writable = (path: string) => access(path, constants.W_OK).then(() => true, () => false)

/** Why a file cannot be written at `path` under `cwd`: a file where a folder goes, a folder where the file goes, or no leave to write it. */
async function blockedPath(cwd: string, path: string): Promise<string | null> {
  const kind = await kindOf(join(cwd, path))
  if (kind === 'folder') return `${path} is a folder`
  if (kind === 'file') return await writable(join(cwd, path)) ? null : `${path} cannot be written`
  for (let parent = dirname(path); ; parent = dirname(parent)) {
    const found = await kindOf(join(cwd, parent))
    if (found === 'file') return `${parent} is a file, so ${path} cannot be in it`
    if (found === 'folder') return await writable(join(cwd, parent)) ? null : `${parent === '.' ? 'this folder' : parent} cannot be written, so ${path} cannot be made in it`
    if (parent === '.' || parent === '/' || dirname(parent) === parent) return null
  }
}

/** Where `path` really is, through the links on its way; null when a link on its way leads to nothing. */
async function realOf(path: string): Promise<string | null> {
  const rest: string[] = []
  for (let at = path; ; at = dirname(at)) {
    if (await lstat(at).then(() => true, () => false)) {
      const real = await realpath(at).catch(() => null)
      return real === null ? null : join(real, ...rest.toReversed())
    }
    if (dirname(at) === at) return path
    rest.push(basename(at))
  }
}

/** The project `path` is in: its monorepo, or else the nearest folder with a package.json; `cwd` without one. */
async function projectOf(path: string, cwd: string): Promise<string> {
  const workspace = await findWorkspaceRoot(dirname(path))
  if (workspace) return workspace.folder
  for (let folder = dirname(path); ; folder = dirname(folder)) {
    if (await Bun.file(join(folder, 'package.json')).exists()) return folder
    if (dirname(folder) === folder) return cwd
  }
}

/** Why `path` (from `cwd`) cannot be written: a link on its way leads out of its project, or to nothing. */
async function outsideProject(cwd: string, path: string): Promise<string | null> {
  const at = join(cwd, path)
  const real = await realOf(at)
  if (real === null) return `${path} is a link to nothing, and newt writes no file through it`
  const project = await realOf(await projectOf(at, cwd)) ?? cwd
  if (real === project || real.startsWith(`${project}${sep}`)) return null
  return `${path} is a link out of the project, to ${relative(project, real)}, and newt writes nothing outside it`
}
