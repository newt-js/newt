// Each style's built sheet is plain CSS an app links as it is: the markers' rules, the utilities the components use and
// the theme, all of it in layers. Its Tailwind source leaves Tailwind to the app that imports it.
import { mkdtemp }              from 'node:fs/promises'
import { rm }                   from 'node:fs/promises'
import { tmpdir }               from 'node:os'
import { join }                 from 'node:path'
// --------------------------------------------------------
import { STYLES }               from '../build-styles'
import { buildStyles }          from '../build-styles'
import { writeTailwindSources } from '../build-styles'

const MARKERS = ['cn-button', 'cn-card', 'cn-input', 'cn-select-trigger', 'cn-dropdown-menu-item', 'cn-sidebar-menu-button']
/** The custom properties the components set on their own elements: popover, sidebar, toggle group, skeleton. */
const SET_BY_COMPONENTS = ['--transform-origin', '--sidebar-width', '--sidebar-width-icon', '--gap', '--skeleton-width']
const UTILITIES = ['flex', 'items-center', 'size-4', 'sr-only', 'animate-spin', 'scroll-fade-b', 'shimmer']

/** The heads of the sheet's outermost rules: its at-rules and the selectors of the rules in no layer. */
function outermost(css: string): string[] {
  const heads: string[] = []
  let depth = 0
  let start = 0
  for (const [at, char] of [...css].entries()) {
    if (char === '{' && depth++ === 0) heads.push(css.slice(start, at).replace(/\/\*.*?\*\//s, '').trim())
    if (char === '}' && --depth === 0) start = at + 1
    if (char === ';' && depth === 0) start = at + 1
  }
  return heads
}

/**
 * The custom properties the sheet declares page-wide: in a rule whose selector names no class, attribute or id, as
 * `:root`, `*` or `html` (a keyframe's `from`, `to` and `50%` aside).
 */
function pageWide(css: string): string[] {
  const rules = css.matchAll(/([^{}]*)\{([^{}]*)\}/g)
  const global = [...rules].filter(([, selector]) => !/[.[#]|^\s*(from|to|[\d.]+%)\s*$/.test(selector!.split(/[;}]/).pop()!))
  return [...new Set(global.flatMap(([, , body]) => [...body!.matchAll(/(?:^|;)\s*(--[\w-]+)\s*:/g)].map(([, name]) => name!)))]
}

describe('the built style sheets', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'newt-ui-styles-'))
  await buildStyles(folder)
  afterAll(() => rm(folder, { recursive: true, force: true }))

  it.each(STYLES)('%s.css has the markers\' rules, the utilities and the theme, and no directive of Tailwind', async style => {
    const css = await Bun.file(join(folder, `${style}.css`)).text()
    for (const marker of MARKERS) expect(css).toContain(`.${marker}{`)
    for (const utility of UTILITIES) expect(css).toContain(`.${utility}{`)
    expect(css).toContain('.bg-primary{background-color:var(--ui-primary)}')
    expect(css).toMatch(/\.dark\{--ui-background:/)
    expect(css).not.toMatch(/@apply|@tailwind|@theme|@utility|@custom-variant/)
  })

  it.each(STYLES)('%s.css has every rule in a layer but ng-icon\'s size', async style => {
    const rules = outermost(await Bun.file(join(folder, `${style}.css`)).text()).filter(head => !/^@(layer|property|keyframes)\b/.test(head))
    expect(rules).toEqual(['ng-icon[class*=size-]'])
  })

  // Tailwind's `--tw-*` are its own utilities' state, set to `initial` on every element for the browsers without
  // `@property`: an app's Tailwind declares the same ones.
  it.each(STYLES)('%s.css declares no custom property on the page but the theme\'s `--ui-*` and Tailwind\'s `--tw-*`', async style => {
    const names = pageWide(await Bun.file(join(folder, `${style}.css`)).text())
    expect(names.filter(name => !/^--(ui|tw)-/.test(name))).toEqual([])
    expect(names).toContain('--ui-primary')
  })

  // A variable read and never declared falls back to nothing: tw-animate-css's `var(--spacing)` once left every slide
  // at 0. Those the components set on their elements, in their code, are declared there.
  it.each(STYLES)('%s.css reads no custom property it never declares', async style => {
    const css = await Bun.file(join(folder, `${style}.css`)).text()
    const declared = new Set([...css.matchAll(/(?:[{;]|@property )\s*(--[\w-]+)\s*[:{]/g)].map(([, name]) => name!))
    const read = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name!))
    const undeclared = [...read].filter(name => !declared.has(name) && !/^--(ui|tw)(-|$)/.test(name) && !SET_BY_COMPONENTS.includes(name))
    expect(undeclared).toEqual([])
  })
})

describe('the Tailwind sources', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'newt-ui-tailwind-'))
  await writeTailwindSources(folder)
  afterAll(() => rm(folder, { recursive: true, force: true }))

  it.each(STYLES)('%s.css brings the components\' CSS and the style to the app\'s Tailwind, never a Tailwind of its own', async style => {
    const entry = await Bun.file(join(folder, `${style}.css`)).text()
    expect(entry).toContain(`@import './css/styles/style-${style}.css' layer(components);`)
    expect(entry).toContain(`@source '../fesm2022';`)
    for await (const path of new Bun.Glob('**/*.css').scan(folder)) {
      expect(await Bun.file(join(folder, path)).text()).not.toMatch(/^@import ['"]tailwindcss/m)
    }
  })
})
