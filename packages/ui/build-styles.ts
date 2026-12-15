// bun build-styles.ts [folder]: one style sheet per style, `dist/styles/<style>.css` unless told where, built with Tailwind.
import { $ }    from 'bun'
import { join } from 'node:path'

export const STYLES = ['luma', 'lyra', 'maia', 'mira', 'nova', 'rhea', 'sera', 'vega']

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

if (import.meta.main) await buildStyles(Bun.argv[2] ?? join(import.meta.dir, 'dist/styles'))
