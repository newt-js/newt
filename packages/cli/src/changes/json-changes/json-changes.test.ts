import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
import { join }          from 'node:path'
// --------------------------------------------------------
import { diskFiles }     from '../../testing/testing'
import { emptyFolder }   from '../../testing/testing'
import { folderWith }    from '../../testing/testing'
import { virtualFiles }  from '../virtual-files/virtual-files'
import { completeJson }  from './json-changes'
import { removeJsonKey } from './json-changes'

describe('completeJson', () => {
  test('sorted: each key it lacks where its order puts it, above the comment of the key after it; appended in an object out of order', async () => {
    const cwd = await folderWith('package.json', '{\n  "dependencies": {\n    "@newt-js/core": "^1.0.0",\n    // the schemas\n    "zod": "4.3.6"\n  }\n}\n')
    const values = { dependencies: { '@newt-js/ui-basecoat': '^1.0.0', '@newt-js/html': '^1.0.0', 'zz': '1' } }
    await completeJson('package.json', values, diskFiles(cwd), true)
    expect(await Bun.file(join(cwd, 'package.json')).text()).toBe('{\n  "dependencies": {\n    "@newt-js/core": "^1.0.0",\n    "@newt-js/html": "^1.0.0",\n    "@newt-js/ui-basecoat": "^1.0.0",\n    // the schemas\n    "zod": "4.3.6",\n    "zz": "1"\n  }\n}\n')
    const unordered = await folderWith('package.json', '{\n  "dependencies": {\n    "zod": "4.3.6",\n    "@newt-js/core": "^1.0.0"\n  }\n}\n')
    await completeJson('package.json', { dependencies: { '@newt-js/html': '^1.0.0' } }, diskFiles(unordered), true)
    expect(await Bun.file(join(unordered, 'package.json')).text()).toBe('{\n  "dependencies": {\n    "zod": "4.3.6",\n    "@newt-js/core": "^1.0.0",\n    "@newt-js/html": "^1.0.0"\n  }\n}\n')
  })

  test('adds what is missing, keeping the indentation of the file', async () => {
    const cwd = await folderWith('package.json', '{\n    "name": "shop"\n}\n')
    expect(await completeJson('package.json', { type: 'module' }, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await Bun.file(join(cwd, 'package.json')).text()).toBe('{\n    "name": "shop",\n    "type": "module"\n}\n')
  })

  test('fills an object holding a comment alone, keeping the comment', async () => {
    const cwd = await folderWith('tsconfig.json', '{\n  "compilerOptions": {\n    // to come\n  }\n}\n')
    await completeJson('tsconfig.json', { compilerOptions: { strict: true } }, diskFiles(cwd))
    expect(await Bun.file(join(cwd, 'tsconfig.json')).text()).toBe('{\n  "compilerOptions": {\n    // to come\n    "strict": true\n  }\n}\n')
  })

  test('warns of a value that differs, and leaves it', async () => {
    const cwd = await folderWith('package.json', '{ "type": "commonjs" }')
    expect(await completeJson('package.json', { type: 'module' }, diskFiles(cwd))).toEqual({
      status: 'skipped',
      note: 'up to date',
      warnings: ['package.json: type is "commonjs", newt\'s is "module"; newt left it as it is'],
    })
    expect(await Bun.file(join(cwd, 'package.json')).text()).toBe('{ "type": "commonjs" }')
  })

  test('creates the file when it is not there', async () => {
    const cwd = emptyFolder()
    expect((await completeJson('package.json', { name: 'shop' }, diskFiles(cwd))).status).toBe('created')
    expect(await Bun.file(join(cwd, 'package.json')).json()).toEqual({ name: 'shop' })
  })

  test('leaves a file that is not JSON, and warns', async () => {
    const cwd = await folderWith('package.json', '{ nope')
    expect(await completeJson('package.json', { name: 'shop' }, diskFiles(cwd))).toEqual({
      status: 'skipped',
      note: 'not valid JSON',
      failed: true,
      warnings: ['package.json is not valid JSON, so newt left it as it is: add to it {"name":"shop"}'],
    })
  })

  test('the second time, nothing changes', async () => {
    const cwd = await folderWith('package.json', '{ "name": "shop" }')
    await completeJson('package.json', { type: 'module' }, diskFiles(cwd))
    expect((await completeJson('package.json', { type: 'module' }, diskFiles(cwd))).status).toBe('skipped')
  })

  test('a dry run writes nothing', async () => {
    const cwd = await folderWith('package.json', '{ "name": "shop" }')
    expect((await completeJson('package.json', { type: 'module' }, virtualFiles(cwd))).status).toBe('updated')
    expect(await Bun.file(join(cwd, 'package.json')).text()).toBe('{ "name": "shop" }')
  })

  test('completes a JSONC file by its text, its comments and layout kept', async () => {
    const cwd = await folderWith('tsconfig.json', '{\n  "compilerOptions": {\n    // Bundler mode\n    "strict": true,\n  },\n}\n')
    await completeJson('tsconfig.json', { compilerOptions: { lib: ['DOM'] }, exclude: ['x'] }, diskFiles(cwd))
    expect(await Bun.file(join(cwd, 'tsconfig.json')).text()).toBe('{\n  "compilerOptions": {\n    // Bundler mode\n    "strict": true,\n    "lib": [\n      "DOM"\n    ],\n  },\n  "exclude": [\n    "x"\n  ],\n}\n')
  })

  test('adds the items an array lacks on its own line', async () => {
    const cwd = await folderWith('package.json', '{ "workspaces": ["packages/*"] }\n')
    await completeJson('package.json', { workspaces: ['apps/*'] }, diskFiles(cwd))
    expect(await Bun.file(join(cwd, 'package.json')).text()).toBe('{ "workspaces": ["packages/*", "apps/*"] }\n')
  })
})

const CHANGE = { action: 'remove-json-key' as const, path: 'package.json', key: 'module', value: 'index.ts', whenMissing: 'index.ts' }

async function folderWithFiles(files: Record<string, string>): Promise<string> {
  const cwd = emptyFolder()
  for (const [path, content] of Object.entries(files)) await Bun.write(join(cwd, path), content)
  return cwd
}

describe('removeJsonKey', () => {
  test('removes the key once the file is gone', async () => {
    const cwd = await folderWithFiles({ 'package.json': '{\n  "name": "shop",\n  "module": "index.ts"\n}\n' })
    expect(await removeJsonKey(CHANGE, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await Bun.file(join(cwd, 'package.json')).text()).toBe('{\n  "name": "shop"\n}\n')
  })

  test('keeps the key while the file is there', async () => {
    const cwd = await folderWithFiles({ 'package.json': '{ "module": "index.ts" }', 'index.ts': '' })
    expect((await removeJsonKey(CHANGE, diskFiles(cwd))).status).toBe('skipped')
  })

  test('keeps the key when it holds another value', async () => {
    const cwd = await folderWithFiles({ 'package.json': '{ "module": "main.ts" }' })
    expect((await removeJsonKey(CHANGE, diskFiles(cwd))).status).toBe('skipped')
    expect(await Bun.file(join(cwd, 'package.json')).json()).toEqual({ module: 'main.ts' })
  })

  test('sees a file removed earlier in a dry run', async () => {
    const cwd = await folderWithFiles({ 'package.json': '{ "module": "index.ts" }', 'index.ts': '' })
    const files = virtualFiles(cwd)
    await files.remove('index.ts')
    expect((await removeJsonKey(CHANGE, files)).status).toBe('updated')
    expect(await Bun.file(join(cwd, 'package.json')).json()).toEqual({ module: 'index.ts' })
  })
})
