import { describe }               from 'bun:test'
import { expect }                 from 'bun:test'
import { test }                   from 'bun:test'
import { mkdtempSync }            from 'node:fs'
import { tmpdir }                 from 'node:os'
import { join }                   from 'node:path'
// --------------------------------------------------------
import type { EnsureBlockChange } from '../../commands/command'
import { diskFiles }              from '../../testing/disk-files/disk-files'
import { ensureBlock }            from './ensure-block'

const CHANGE: EnsureBlockChange = { action: 'ensure-block', path: 'AGENTS.md', name: 'newt', block: '# newt\n\nRead the guides.', rest: '# Project\n' }

async function folderWith(content: string | null): Promise<string> {
  const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-block-'))
  if (content !== null) await Bun.write(join(cwd, 'AGENTS.md'), content)
  return cwd
}

const read = (cwd: string) => Bun.file(join(cwd, 'AGENTS.md')).text()

describe('ensureBlock', () => {
  test('writes the block and the rest when the file is not there', async () => {
    const cwd = await folderWith(null)
    expect(await ensureBlock(CHANGE, diskFiles(cwd))).toEqual({ status: 'created', warnings: [] })
    expect(await read(cwd)).toBe('<!-- newt:start -->\n# newt\n\nRead the guides.\n<!-- newt:end -->\n\n# Project\n')
  })

  test('puts the block first in a file that lacks it, and keeps what it has', async () => {
    const cwd = await folderWith('# Mine\n\nMy rules.\n')
    expect(await ensureBlock(CHANGE, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await read(cwd)).toBe('<!-- newt:start -->\n# newt\n\nRead the guides.\n<!-- newt:end -->\n\n# Mine\n\nMy rules.\n')
  })

  test('replaces a block that changed, and nothing outside it', async () => {
    const cwd = await folderWith('Intro\n<!-- newt:start -->\nold\n<!-- newt:end -->\n\n# Mine\n')
    expect(await ensureBlock(CHANGE, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await read(cwd)).toBe('Intro\n<!-- newt:start -->\n# newt\n\nRead the guides.\n<!-- newt:end -->\n\n# Mine\n')
  })

  test('leaves a block that is up to date', async () => {
    const cwd = await folderWith('<!-- newt:start -->\n# newt\n\nRead the guides.\n<!-- newt:end -->\n\n# Mine\n')
    expect(await ensureBlock(CHANGE, diskFiles(cwd))).toEqual({ status: 'skipped', note: 'up to date', warnings: [] })
  })
})
