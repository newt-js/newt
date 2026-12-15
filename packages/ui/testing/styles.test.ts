// The style sheets and the sources agree: each sheet has a rule for every marker the components use, and no rule for one
// they do not.
import { join }   from 'node:path'
// --------------------------------------------------------
import { STYLES } from '../build-styles'

const PACKAGE = join(import.meta.dir, '..')
const SHEETS = join(PACKAGE, 'core/css/styles')
const MARKER = /(?<![\w-])cn-[a-z0-9]+(?:-[a-z0-9]+)*(?![\w-])/g
const RULE = /^\s*\.(cn-[a-z0-9-]+)/gm

async function used(): Promise<Set<string>> {
  const markers = new Set<string>()
  // The sources are the entries' folders, each with its ng-package.json.
  for await (const entry of new Bun.Glob('*/ng-package.json').scan(PACKAGE)) {
    const folder = join(PACKAGE, entry, '..')
    for await (const path of new Bun.Glob('**/*.ts').scan(folder)) {
      if (!path.endsWith('.test.ts')) for (const [marker] of (await Bun.file(join(folder, path)).text()).matchAll(MARKER)) markers.add(marker)
    }
  }
  return markers
}

async function rules(sheet: string): Promise<Set<string>> {
  return new Set([...(await Bun.file(join(SHEETS, sheet)).text()).matchAll(RULE)].map(([, marker]) => marker!))
}

describe('style sheets', async () => {
  const markers = await used()
  const menu = await rules('menu.css')

  it.each(STYLES)('style-%s.css has a rule for each marker in use, and none other', async style => {
    // The menu's markers are no style's: menu.css styles the translucent one, and the host gives the other `dark`.
    const expected = [...markers].filter(marker => !marker.startsWith('cn-menu-')).sort()
    expect([...(await rules(`style-${style}.css`))].sort()).toEqual(expected)
  })

  it('menu.css has a rule for the translucent menu, which is in use', () => {
    expect([...menu]).toEqual(['cn-menu-translucent'])
    expect(markers).toContain('cn-menu-translucent')
    expect(markers).toContain('cn-menu-target')
  })
})
