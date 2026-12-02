import type { EnsureBlockChange } from '../../commands/command'
import type { ChangeOutcome }     from '../change-outcome'
import type { VirtualFiles }      from '../virtual-files/virtual-files'

const START = (name: string) => `<!-- ${name}:start -->`
const END = (name: string) => `<!-- ${name}:end -->`

/**
 * Keeps a block of its own at the top of a file, between `<!-- name:start -->` and `<!-- name:end -->`: writes it
 * with `rest` after it when the file is not there, puts it first when the file lacks it, and replaces it when it
 * changed. What the file has outside the block is never touched.
 */
export async function ensureBlock({ path, name, block, rest }: EnsureBlockChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const wrapped = `${START(name)}\n${block.replace(/\n*$/, '')}\n${END(name)}`
  const text = await files.read(path)
  if (text === null) {
    await files.write(path, `${wrapped}\n\n${rest.replace(/\n*$/, '')}\n`)
    return { status: 'created', warnings: [] }
  }
  const start = text.indexOf(START(name))
  const end = text.indexOf(END(name))
  if (start === -1 || end < start) {
    await files.write(path, `${wrapped}\n\n${text.replace(/^\n*/, '')}`)
    return { status: 'updated', warnings: [] }
  }
  const updated = `${text.slice(0, start)}${wrapped}${text.slice(end + END(name).length)}`
  if (updated === text) {
    return { status: 'skipped', note: 'up to date', warnings: [] }
  }
  await files.write(path, updated)
  return { status: 'updated', warnings: [] }
}
