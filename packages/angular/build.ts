import { $ }                   from 'bun'
import { rm }                  from 'node:fs/promises'
import { join }                from 'node:path'
// --------------------------------------------------------
import { default as manifest } from './package.json'

/**
 * Builds what @newt-js/angular publishes into dist: one ES module, its .d.ts and a package.json that points at them,
 * since Angular's builder never compiles another package's TypeScript.
 */
const DIST = join(import.meta.dir, 'dist')

await rm(DIST, { recursive: true, force: true })
const built = await Bun.build({
  entrypoints: [join(import.meta.dir, 'src/index.ts')],
  outdir: DIST,
  target: 'browser',
  format: 'esm',
})
if (!built.success) throw new AggregateError(built.logs, 'The bundle did not build')
await $`tsc -p tsconfig.build.json`.cwd(import.meta.dir)

// Its tests' packages are not the published one's.
const { scripts, files, devDependencies, ...published } = manifest
await Bun.write(join(DIST, 'package.json'), JSON.stringify({
  ...published,
  exports: { '.': { types: './index.d.ts', default: './index.js' } },
}, null, 2) + '\n')
for (const file of ['README.md', 'LICENSE']) await Bun.write(join(DIST, file), Bun.file(join(import.meta.dir, file)))
