// bun build-styles.ts [folder]: the two ways an app takes a style, in `folder` (`dist` unless told): `styles/<style>.css`
// built with Tailwind, for an app without it, and `tailwind/<style>.css`, sources for an app's own Tailwind.
import { $ }    from 'bun'
import { cp }   from 'node:fs/promises'
import { join } from 'node:path'

export const STYLES = ['luma', 'lyra', 'maia', 'mira', 'nova', 'rhea', 'sera', 'vega']

const CSS = join(import.meta.dir, 'core/css')

/** Writes each style's sheet, minified, into `folder`: what every style is built on, and the style on top. */
export async function buildStyles(folder: string): Promise<void> {
  await Promise.all(STYLES.map(async style => {
    const input = Buffer.from([
      `@import './core/css/index.css';`,
      `@import './core/css/styles/style-${style}.css' layer(components);`,
      `@import './core/css/styles/menu.css' layer(components);`,
    ].join('\n'))
    await $`bun --bun tailwindcss --input - --output ${join(folder, `${style}.css`)} --minify --silent < ${input}`.cwd(import.meta.dir)
  }))
}

/**
 * Writes into `folder`, one level below the package's root, each style as a source an app's Tailwind imports: the
 * components' CSS, which it copies into `folder/css`, the style on top, and the package's code for Tailwind to scan.
 */
export async function writeTailwindSources(folder: string): Promise<void> {
  await cp(CSS, join(folder, 'css'), { recursive: true, filter: path => !/index\.css$|\.md$/.test(path) })
  await Promise.all(STYLES.map(style => Bun.write(join(folder, `${style}.css`), [
    `/* @newt-js/ui's ${style}, for an app's own Tailwind: imported after \`@import 'tailwindcss'\`. See the README. */`,
    '',
    `@source '../fesm2022';`,
    `@import './css/ui.css';`,
    `@import './css/styles/style-${style}.css' layer(components);`,
    `@import './css/styles/menu.css' layer(components);`,
    '',
  ].join('\n'))))
}

if (import.meta.main) {
  const dist = Bun.argv[2] ?? join(import.meta.dir, 'dist')
  await Promise.all([buildStyles(join(dist, 'styles')), writeTailwindSources(join(dist, 'tailwind'))])
}
