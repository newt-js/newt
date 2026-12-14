import { describe }               from 'bun:test'
import { expect }                 from 'bun:test'
import { test }                   from 'bun:test'
import { join }                   from 'node:path'
// --------------------------------------------------------
import { diskFiles }              from '../../testing/testing'
import { emptyFolder }            from '../../testing/testing'
import { folderWith }             from '../../testing/testing'
import { virtualFiles }           from '../virtual-files/virtual-files'
import type { EnsureBlockChange } from './text-changes'
import { appendBlock }            from './text-changes'
import { completeEnv }            from './text-changes'
import { createFile }             from './text-changes'
import { ensureBlock }            from './text-changes'
import { ensureLines }            from './text-changes'
import { insertLines }            from './text-changes'
import { removeUnchanged }        from './text-changes'
import { replaceLine }            from './text-changes'

describe('removeUnchanged', () => {
  const KEPT = { needs: ['start'], warning: 'it should start' }

  test('creates a file that is not there', async () => {
    const cwd = await folderWith('a.ts', null)
    expect(await createFile({ action: 'create', path: 'a.ts', content: 'start()\n' }, diskFiles(cwd))).toEqual({ status: 'created', warnings: [] })
    expect(await Bun.file(join(cwd, 'a.ts')).text()).toBe('start()\n')
  })

  test('keeps one that is there, warning when it lacks what newt needs of it', async () => {
    const change = { action: 'create' as const, path: 'a.ts', content: 'start()\n', kept: KEPT }
    expect(await createFile(change, diskFiles(await folderWith('a.ts', 'start(1)\n')))).toEqual({ status: 'skipped', note: 'already exists', warnings: [] })
    expect((await createFile(change, diskFiles(await folderWith('a.ts', 'mine()\n')))).warnings).toEqual(['a.ts was there already, so newt kept it: it should start'])
  })

  test('what it needs is found whatever its case', async () => {
    const change = { action: 'create' as const, path: 'tsconfig.json', content: '', kept: { needs: ['"bundler"'], warning: 'bundler' } }
    expect((await createFile(change, diskFiles(await folderWith('a.ts', '{ "moduleResolution": "Bundler" }')))).warnings).toEqual([])
  })

  const CHANGE = { action: 'remove-unchanged' as const, path: 'index.ts', content: 'hello\n', why: 'the backend starts at src/index.ts' }

  test('removes the file while it is as it was made', async () => {
    const cwd = await folderWith('index.ts', 'hello\n')
    expect(await removeUnchanged(CHANGE, diskFiles(cwd))).toEqual({ status: 'removed', note: 'the backend starts at src/index.ts', warnings: [] })
    expect(await Bun.file(join(cwd, 'index.ts')).exists()).toBe(false)
  })

  test('leaves a file someone changed, and warns', async () => {
    const cwd = await folderWith('index.ts', 'mine\n')
    expect(await removeUnchanged(CHANGE, diskFiles(cwd))).toEqual({
      status: 'skipped',
      note: 'changed',
      warnings: ['index.ts was changed, so newt left it, though the backend starts at src/index.ts'],
    })
    expect(await Bun.file(join(cwd, 'index.ts')).text()).toBe('mine\n')
  })

  test('skips a file that is not there', async () => {
    expect((await removeUnchanged(CHANGE, virtualFiles(emptyFolder()))).status).toBe('skipped')
  })

  test('a dry run removes nothing', async () => {
    const cwd = await folderWith('index.ts', 'hello\n')
    expect((await removeUnchanged(CHANGE, virtualFiles(cwd))).status).toBe('removed')
    expect(await Bun.file(join(cwd, 'index.ts')).exists()).toBe(true)
  })
})
describe('ensureLines', () => {
  test('adds at the end the lines that are missing', async () => {
    const cwd = await folderWith('.gitignore', 'node_modules\n.env\n')
    expect(await ensureLines({ action: 'ensure-lines', path: '.gitignore', lines: ['node_modules', 'data'] }, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await Bun.file(join(cwd, '.gitignore')).text()).toBe('node_modules\n.env\ndata\n')
  })

  test('adds a line break first when the file ends without one', async () => {
    const cwd = await folderWith('CLAUDE.md', '# Rules')
    await ensureLines({ action: 'ensure-lines', path: 'CLAUDE.md', lines: ['@AGENTS.md'] }, diskFiles(cwd))
    expect(await Bun.file(join(cwd, 'CLAUDE.md')).text()).toBe('# Rules\n@AGENTS.md\n')
  })

  test('changes nothing when every line is there', async () => {
    const cwd = await folderWith('.gitignore', 'data\n')
    expect(await ensureLines({ action: 'ensure-lines', path: '.gitignore', lines: ['data'] }, diskFiles(cwd))).toEqual({ status: 'skipped', note: 'up to date', warnings: [] })
  })

  test('creates the file when it is not there', async () => {
    const cwd = emptyFolder()
    expect((await ensureLines({ action: 'ensure-lines', path: '.gitignore', lines: ['data', '.env'] }, diskFiles(cwd))).status).toBe('created')
    expect(await Bun.file(join(cwd, '.gitignore')).text()).toBe('data\n.env\n')
  })

  test('a dry run writes nothing', async () => {
    const cwd = await folderWith('.gitignore', 'node_modules\n')
    expect((await ensureLines({ action: 'ensure-lines', path: '.gitignore', lines: ['data'] }, virtualFiles(cwd))).status).toBe('updated')
    expect(await Bun.file(join(cwd, '.gitignore')).text()).toBe('node_modules\n')
  })
})
describe('completeEnv', () => {
  test('adds the variables it does not define', async () => {
    const cwd = await folderWith('.env', 'PORT=3000\n')
    expect(await completeEnv({ action: 'complete-env', path: '.env', variables: { SHOP_DATABASE: 'data/databases/shop/shop.sqlite' } }, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await Bun.file(join(cwd, '.env')).text()).toBe('PORT=3000\nSHOP_DATABASE=data/databases/shop/shop.sqlite\n')
  })

  test('never changes a value it has, even another one', async () => {
    const cwd = await folderWith('.env', 'SHOP_DATABASE=/var/shop.sqlite\nexport PORT = 4000\n')
    expect((await completeEnv({ action: 'complete-env', path: '.env', variables: { SHOP_DATABASE: 'data/databases/shop/shop.sqlite', PORT: '3000' } }, diskFiles(cwd))).status).toBe('skipped')
    expect(await Bun.file(join(cwd, '.env')).text()).toBe('SHOP_DATABASE=/var/shop.sqlite\nexport PORT = 4000\n')
  })

  test('creates the file when it is not there', async () => {
    const cwd = emptyFolder()
    expect((await completeEnv({ action: 'complete-env', path: '.env.test', variables: { SHOP_DATABASE: ':memory:' } }, diskFiles(cwd))).status).toBe('created')
    expect(await Bun.file(join(cwd, '.env.test')).text()).toBe('SHOP_DATABASE=:memory:\n')
  })
})
describe('ensureBlock', () => {
  const CHANGE: EnsureBlockChange = { action: 'ensure-block', path: 'AGENTS.md', name: 'newt', block: '# newt\n\nRead the guides.', rest: '# Project\n' }


  const read = (cwd: string) => Bun.file(join(cwd, 'AGENTS.md')).text()

  test('writes the block and the rest when the file is not there', async () => {
    const cwd = await folderWith('AGENTS.md', null)
    expect(await ensureBlock(CHANGE, diskFiles(cwd))).toEqual({ status: 'created', warnings: [] })
    expect(await read(cwd)).toBe('<!-- newt:start -->\n# newt\n\nRead the guides.\n<!-- newt:end -->\n\n# Project\n')
  })

  test('puts the block first in a file that lacks it, and keeps what it has', async () => {
    const cwd = await folderWith('AGENTS.md', '# Mine\n\nMy rules.\n')
    expect(await ensureBlock(CHANGE, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await read(cwd)).toBe('<!-- newt:start -->\n# newt\n\nRead the guides.\n<!-- newt:end -->\n\n# Mine\n\nMy rules.\n')
  })

  test('replaces a block that changed, and nothing outside it', async () => {
    const cwd = await folderWith('AGENTS.md', 'Intro\n<!-- newt:start -->\nold\n<!-- newt:end -->\n\n# Mine\n')
    expect(await ensureBlock(CHANGE, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await read(cwd)).toBe('Intro\n<!-- newt:start -->\n# newt\n\nRead the guides.\n<!-- newt:end -->\n\n# Mine\n')
  })

  test('leaves a block that is up to date', async () => {
    const cwd = await folderWith('AGENTS.md', '<!-- newt:start -->\n# newt\n\nRead the guides.\n<!-- newt:end -->\n\n# Mine\n')
    expect(await ensureBlock(CHANGE, diskFiles(cwd))).toEqual({ status: 'skipped', note: 'up to date', warnings: [] })
  })
})
describe('appendBlock', () => {
  test('appends the block after a blank line', async () => {
    const cwd = await folderWith('f.ts', 'export const a = 1\n')
    expect(await appendBlock({ action: 'append-block', path: 'f.ts', block: 'export const b = 2\nexport type B = 2', imports: [] }, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toBe('export const a = 1\n\nexport const b = 2\nexport type B = 2\n')
  })

  test('not when the file has its first line already', async () => {
    const cwd = await folderWith('f.ts', 'export const b = 2\n')
    expect((await appendBlock({ action: 'append-block', path: 'f.ts', block: 'export const b = 2', imports: [] }, diskFiles(cwd))).status).toBe('skipped')
  })

  test('nor when it has it in other quotes and with a semicolon', async () => {
    const cwd = await folderWith('f.ts', 'test("GET /sales/orders", async () => {\n  run();\n});\n')
    expect((await appendBlock({ action: 'append-block', path: 'f.ts', block: "test('GET /sales/orders', async () => {\n  run()\n})", imports: [] }, diskFiles(cwd))).status).toBe('skipped')
  })

  test('says what to add to a file that is not there', async () => {
    const outcome = await appendBlock({ action: 'append-block', path: 'f.ts', block: 'export const b = 2', imports: [] }, virtualFiles(emptyFolder()))
    expect(outcome.warnings).toEqual(['f.ts is not there, so newt did not add to it:\nexport const b = 2'])
  })
})
describe('insertLines', () => {
  const FILE = "import { a } from 'a'\n\nexport function f() {\n  const list = []\n  return list\n}\n"

  const CHANGE = { action: 'insert-lines' as const, path: 'f.ts', anchor: '  return list', position: 'before' as const, lines: ['  list.push(b)'], imports: ["import { b } from 'b'"] }

  test('inserts the lines before the line, and the imports after the last import', async () => {
    const cwd = await folderWith('f.ts', FILE)
    expect(await insertLines(CHANGE, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toBe("import { a } from 'a'\nimport { b } from 'b'\n\nexport function f() {\n  const list = []\n  list.push(b)\n  return list\n}\n")
  })

  test('or after it', async () => {
    const cwd = await folderWith('f.ts', FILE)
    await insertLines({ ...CHANGE, anchor: '  const list = []', position: 'after' }, diskFiles(cwd))
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toContain('  const list = []\n  list.push(b)\n  return list')
  })

  test('or at the end of the block its anchor opens, past the blocks inside it; with no block, it says what to add', async () => {
    const cwd = await folderWith('f.ts', FILE.replace('  return list', '  if (a) {\n    list.push(a)\n  }\n  return list'))
    await insertLines({ ...CHANGE, anchor: 'export function f() {', position: 'end' }, diskFiles(cwd))
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toContain('  }\n  return list\n  list.push(b)\n}\n')
    const none = await folderWith('f.ts', FILE)
    expect((await insertLines({ ...CHANGE, anchor: '  const list = []', position: 'end' }, diskFiles(none))).failed).toBe(true)
  })

  test('on a file with double quotes and semicolons, it finds the line and what it added already', async () => {
    const cwd = await folderWith('f.ts', 'import { a } from "a";\nimport { b } from "b";\n\nexport function f() {\n  const list = [];\n  list.push(b);\n  return list;\n}\n')
    expect((await insertLines(CHANGE, diskFiles(cwd))).status).toBe('skipped')
    const other = await folderWith('f.ts', 'import { a } from "a";\n\nexport function f() {\n  const list = [];\n  return list;\n}\n')
    await insertLines(CHANGE, diskFiles(other))
    expect(await Bun.file(join(other, 'f.ts')).text()).toContain('  const list = [];\n  list.push(b)\n  return list;\n')
  })

  test('the second time, nothing changes', async () => {
    const cwd = await folderWith('f.ts', FILE)
    await insertLines(CHANGE, diskFiles(cwd))
    expect((await insertLines(CHANGE, diskFiles(cwd))).status).toBe('skipped')
  })

  test('where the line is not, changes nothing and says what to add', async () => {
    const cwd = await folderWith('f.ts', 'export const list = []\n')
    expect(await insertLines(CHANGE, diskFiles(cwd))).toEqual({
      status: 'skipped',
      note: 'not as newt wrote it',
      failed: true,
      warnings: ["f.ts is not as newt wrote it, so newt did not change it: add import { b } from 'b'; list.push(b)"],
    })
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toBe('export const list = []\n')
  })

  test('a dry run writes nothing', async () => {
    const cwd = await folderWith('f.ts', FILE)
    expect((await insertLines(CHANGE, virtualFiles(cwd))).status).toBe('updated')
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toBe(FILE)
  })

  test('a block whose lines are elsewhere in the file is inserted whole', async () => {
    const cwd = await folderWith('f.ts', 'function f() {\n  return list\n}\n')
    const block = { ...CHANGE, imports: [], anchor: 'function f() {', position: 'after' as const, lines: ['  g()', '}', 'function h() {'] }
    expect((await insertLines(block, diskFiles(cwd))).status).toBe('updated')
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toBe('function f() {\n  g()\n}\nfunction h() {\n  return list\n}\n')
    expect((await insertLines(block, diskFiles(cwd))).status).toBe('skipped')
  })

  test('adds an import after a multi-line import, and not one the file has under another shape', async () => {
    const cwd = await folderWith('f.ts', "import {\n  a,\n  b,\n} from 'a'\n\nexport function f() {\n  const list = []\n  return list\n}\n")
    await insertLines({ ...CHANGE, imports: ["import { b } from 'a'", "import { c } from 'c'"] }, diskFiles(cwd))
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toStartWith("import {\n  a,\n  b,\n} from 'a'\nimport { c } from 'c'\n")
  })
})
describe('replaceLine', () => {
  const FILE = "import { a } from 'a'\n\nconst x = a()\n"

  const CHANGE = { action: 'replace-line' as const, path: 'f.ts', line: 'const x = a()', with: 'const x = a(b)', imports: ["import { b } from 'b'"] }

  test('replaces the line and adds its imports', async () => {
    const cwd = await folderWith('f.ts', FILE)
    expect(await replaceLine(CHANGE, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toBe("import { a } from 'a'\nimport { b } from 'b'\n\nconst x = a(b)\n")
  })

  test('on a file with double quotes and semicolons, it replaces the code and keeps the semicolon', async () => {
    const cwd = await folderWith('f.ts', 'import { a } from "a";\n\nconst x = a( );\n')
    await replaceLine(CHANGE, diskFiles(cwd))
    expect(await Bun.file(join(cwd, 'f.ts')).text()).toBe('import { a } from "a";\nimport { b } from \'b\'\n\nconst x = a(b);\n')
    expect((await replaceLine(CHANGE, diskFiles(cwd))).status).toBe('skipped')
  })

  test('the second time, nothing changes', async () => {
    const cwd = await folderWith('f.ts', FILE)
    await replaceLine(CHANGE, diskFiles(cwd))
    expect((await replaceLine(CHANGE, diskFiles(cwd))).status).toBe('skipped')
  })

  test('where the line is not, changes nothing and says what to write', async () => {
    const cwd = await folderWith('f.ts', 'const x = c()\n')
    expect(await replaceLine(CHANGE, diskFiles(cwd))).toEqual({
      status: 'skipped',
      note: 'not as newt wrote it',
      failed: true,
      warnings: ["f.ts is not as newt wrote it, so newt did not change it: write import { b } from 'b'; const x = a(b)"],
    })
  })

  test('not up to date while the old line is still there', async () => {
    const cwd = await folderWith('f.ts', "import { b } from 'b'\nconst x = a()\nconst x = a(b)\n")
    expect((await replaceLine(CHANGE, diskFiles(cwd))).status).toBe('updated')
  })
})
