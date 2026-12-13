import { mkdirSync }     from 'node:fs'
import { mkdtempSync }   from 'node:fs'
import { writeFileSync } from 'node:fs'
import { tmpdir }        from 'node:os'
import { join }          from 'node:path'
// --------------------------------------------------------
import { asRule }        from '../../testing/testing'
import { tester }        from '../../testing/testing'
import { uiWhy }         from './ui-why'

const ROOT = mkdtempSync(join(tmpdir(), 'newt-ui-why-'))

/** A context's own component, its folder with a stylesheet that says this. */
function component(name: string, css: string): string {
  const folder = join(ROOT, `src/contexts/ws/pages/components/ui/${name}`)
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, `${name}.css`), css)
  return join(folder, `${name}.tsx`)
}

const KIND_CARD = component('kind-card', '/* .btn in a comment */\n.kind-card { --kind-card-gap: 0.5rem; border: 1px solid var(--ui-border); color: var( --ui-muted-foreground ); background: url(a.png) }\n.kind-card:hover > .kind-card__title { gap: var(--ui-space) }')
const IMPORTS = component('imports', '@import "basecoat-css";\n.imports { gap: 1rem }')
const OVERRIDES = component('overrides', '.overrides { --radius-lg: 0 }\n.btn { color: red }')
const BASECOAT = component('tinted', '.tinted { color: var(--color-primary); border-radius: var(--radius-lg) }')
const WHY = '/**\n * A big button for a choice.\n *\n * Why: the kit has no card one presses; approved by Angel.\n */\nexport function KindCard() {}'

tester.run('ui-why', asRule(uiWhy), {
  valid: [
    { code: WHY, filename: KIND_CARD },
    { code: `${WHY}\nconst a = <button class="kind-card"><span class="kind-card-title">a</span></button>`, filename: KIND_CARD },
    { code: '// Why: Basecoat has no stepper.\nexport function Stepper() {}', filename: KIND_CARD },
    // Its tests, and what is not a component of components/ui/.
    { code: 'test("a", () => {})', filename: KIND_CARD.replace('.tsx', '.test.tsx') },
    { code: 'export function Rows() {}', filename: '/repo/src/contexts/ws/pages/contacts/contacts.page.tsx' },
  ],
  invalid: [
    {
      code: `${WHY}\nconst a = <button class="btn kind-card" style="color: var(--color-primary)" />`,
      filename: KIND_CARD,
      errors: [{ messageId: 'foreignClass', data: { where: 'class', name: 'btn', own: 'kind-card' } }, { messageId: 'inlineStyle' }],
    },
    { code: WHY, filename: IMPORTS, errors: [{ messageId: 'cssImport', data: { file: 'imports.css', source: '"basecoat-css"' } }] },
    {
      code: WHY,
      filename: OVERRIDES,
      errors: [{ messageId: 'defines', data: { file: 'overrides.css', variable: 'radius-lg', own: 'overrides' } }, { messageId: 'foreignClass', data: { where: 'overrides.css', name: 'btn', own: 'overrides' } }],
    },
    { code: '/** A big button for a choice. */\nexport function KindCard() {}', filename: KIND_CARD, errors: [{ messageId: 'why' }] },
    { code: '/** Why: */\nexport function KindCard() {}', filename: KIND_CARD, errors: [{ messageId: 'why' }] },
    {
      code: WHY,
      filename: BASECOAT,
      errors: [{ messageId: 'variable', data: { file: 'tinted.css', variable: 'color-primary' } }, { messageId: 'variable', data: { file: 'tinted.css', variable: 'radius-lg' } }],
    },
  ],
})
