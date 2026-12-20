import { $ }                   from 'bun'
import { Glob }                from 'bun'
import { cp }                  from 'node:fs/promises'
import { rm }                  from 'node:fs/promises'
import { basename }            from 'node:path'
import { join }                from 'node:path'
// --------------------------------------------------------
import { default as manifest } from './package.json'

/**
 * Builds what @newt-js/ui publishes into dist: each component an ES module with its .d.ts, every package it imports
 * left to the app, and its styles both ways an app takes them: `styles.css`, built with Tailwind, for an app without
 * it, and `tailwind.css`, a source for the app's own Tailwind.
 */
const ROOT = import.meta.dir
const DIST = join(ROOT, 'dist')

/** Each component's name, as its file says: `button`, `dropdown-menu`. */
const COMPONENTS = [...new Glob('*.tsx').scanSync(join(ROOT, 'src'))]
  .filter(file => !file.endsWith('.test.tsx'))
  .map(file => basename(file, '.tsx'))
  .sort()

await rm(DIST, { recursive: true, force: true })
const built = await Bun.build({
  entrypoints: COMPONENTS.map(name => join(ROOT, 'src', `${name}.tsx`)),
  outdir: DIST,
  root: join(ROOT, 'src'),
  target: 'browser',
  format: 'esm',
  splitting: true,
  packages: 'external',
})
if (!built.success) throw new AggregateError(built.logs, 'The components did not build')
await $`tsc -p tsconfig.build.json`.cwd(ROOT)

await cp(join(ROOT, 'src/css'), join(DIST, 'css'), { recursive: true })
await Bun.write(join(DIST, 'tailwind.css'), [
  `/* @newt-js/ui for an app's own Tailwind: imported after \`@import 'tailwindcss'\`. See the README. */`,
  '',
  `@source './*.js';`,
  `@import 'tw-animate-css';`,
  `@import './css/shadcn.css';`,
  `@import './css/theme.css';`,
  '',
].join('\n'))
const input = Buffer.from([
  `@import 'tailwindcss';`,
  `@import 'tw-animate-css';`,
  `@import './src/css/shadcn.css';`,
  `@import './src/css/theme.css';`,
  `@source './dist/*.js';`,
].join('\n'))
await Bun.write(join(DIST, 'styles.css'), await $`bun --bun tailwindcss --input - --minify --silent < ${input}`.cwd(ROOT).text())

// Its build's packages are not the published one's.
const { scripts, devDependencies, ...published } = manifest
await Bun.write(join(DIST, 'package.json'), JSON.stringify({
  ...published,
  exports: {
    ...Object.fromEntries(COMPONENTS.map(name => [`./${name}`, { types: `./${name}.d.ts`, default: `./${name}.js` }])),
    './styles.css': './styles.css',
    './tailwind.css': './tailwind.css',
  },
}, null, 2) + '\n')
for (const file of ['README.md', 'LICENSE']) await Bun.write(join(DIST, file), Bun.file(join(ROOT, file)))
