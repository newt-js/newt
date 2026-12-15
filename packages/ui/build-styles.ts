// bun build-styles.ts [folder]: the two ways an app takes a style, in `folder` (`dist` unless told): `styles/<style>.css`
// built with Tailwind, for an app without it, and `tailwind/<style>.css`, sources for an app's own Tailwind.
import { $ }    from 'bun'
import { cp }   from 'node:fs/promises'
import { join } from 'node:path'

export const STYLES = ['luma', 'lyra', 'maia', 'mira', 'nova', 'rhea', 'sera', 'vega']

const CSS = join(import.meta.dir, 'core/css')

/**
 * Tailwind's spacing, in rem, as index.css gives it. A built sheet never declares `--spacing`, so where tw-animate-css
 * reads it, `calc(2 * var(--spacing) * -1)`, which Tailwind leaves as it is, the length is written in: `-0.5rem`.
 */
const SPACING_REM = 0.25

/** `css` with each `calc(<n> * var(--spacing)[ * -1])` worked out. */
function spaced(css: string): string {
  return css.replace(/calc\((-?[\d.]+) \* var\(--spacing\)( \* -1)?\)/g, (_, times: string, negative?: string) =>
    `${Number(times) * SPACING_REM * (negative ? -1 : 1)}rem`)
}

/** Writes each style's sheet, minified, into `folder`: what every style is built on, and the style on top. */
export async function buildStyles(folder: string): Promise<void> {
  await Promise.all(STYLES.map(async style => {
    const input = Buffer.from([
      `@import './core/css/index.css';`,
      `@import './core/css/styles/style-${style}.css' layer(components);`,
      `@import './core/css/styles/menu.css' layer(components);`,
    ].join('\n'))
    const built = await $`bun --bun tailwindcss --input - --minify --silent < ${input}`.cwd(import.meta.dir).text()
    await Bun.write(join(folder, `${style}.css`), spaced(built))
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
