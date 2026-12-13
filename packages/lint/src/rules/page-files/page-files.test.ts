import { asRule }    from '../../testing/testing'
import { tester }    from '../../testing/testing'
import { pageFiles } from './page-files'

const PAGES = '/repo/src/contexts/ws/pages'
const at = (file: string) => `${PAGES}/${file}`

const PRAGMA = '/** @jsxImportSource @newt-js/html */'

type Case = { code: string, filename: string }

/** Each .tsx case, starting as a .tsx of pages does: the cases below are about the rest. */
function saying<V extends Case, I extends Case>({ valid, invalid }: { valid: V[], invalid: I[] }): { valid: V[], invalid: I[] } {
  const said = <C extends Case>(each: C): C => each.filename.endsWith('.tsx') ? { ...each, code: `${PRAGMA}\n${each.code}` } : each
  return { valid: valid.map(said), invalid: invalid.map(said) }
}

tester.run('page-files', asRule(pageFiles), saying({
  valid: [
    { code: 'export default page(() => <Page />)', filename: at('contacts/page.tsx') },
    { code: 'export default layout(() => <Document />)', filename: at('layout.tsx') },
    { code: 'export default guard(() => undefined)', filename: at('guard.ts') },
    { code: 'export const ContactRows = region(\'contact-rows\', {})', filename: at('contacts/contact-rows.region.tsx') },
    { code: 'export const renameContact = action(schema, run)\nexport type Renamed = 1', filename: at('contacts/rename-contact.action.ts') },
    { code: 'const renameContact = action(schema, run)\nexport { renameContact }', filename: at('contacts/rename-contact.action.ts') },
    { code: 'export const renaming = dialog(\'renaming\')\nexport function RenameContactDialog() {}', filename: at('contacts/rename-contact.dialog.tsx') },
    { code: 'export function ContactForm() {}', filename: at('contacts/contact.form.tsx') },
    { code: 'import { x } from "./contact-row"\nexport function ContactRow() {}', filename: at('contacts/[id]/contact-row.tsx') },
    { code: 'import { KindCard } from "../components/ui/kind-card/kind-card"\nimport { Rows } from "../components/blocks/rows"', filename: at('contacts/kind-choice.tsx') },
    { code: 'import { contact } from "../../modules/contact/contact.schema"', filename: at('contacts/contact-row.tsx') },
    { code: 'import { Badge } from "../../ui/badge/badge"\nexport function KindCard() {}', filename: at('components/ui/kind-card/kind-card.tsx') },
    { code: 'import { KindCard } from "../ui/kind-card/kind-card"', filename: at('components/blocks/kinds.tsx') },
    { code: 'import { Kinds } from "../blocks/kinds"', filename: at('components/layouts/sidebar.tsx') },
    // pages.gen.ts, for href: from any page, however deep.
    { code: 'import { href } from "../../pages.gen"', filename: at('contacts/[contactId]/page.tsx') },
    { code: 'import { href } from "../pages.gen"', filename: at('contacts/contact-row.tsx') },
    // Its tests, and what is not in pages.
    { code: 'export const a = region("b", {})', filename: at('contacts/contacts.page.test.ts') },
    { code: 'export const a = action(s, r)', filename: '/repo/src/contexts/ws/modules/a/a.ts' },
  ],
  invalid: [
    { code: '', filename: at('contacts/Contacts.tsx'), errors: [{ messageId: 'name', data: { name: 'Contacts.tsx' } }] },
    { code: '', filename: at('newContact/page.tsx'), errors: [{ messageId: 'name', data: { name: 'newContact' } }] },
    { code: '', filename: at('contacts/rows.jsx'), errors: [{ messageId: 'kind' }] },
    { code: '', filename: at('components/field.tsx'), errors: [{ messageId: 'components' }] },
    { code: '', filename: at('components/ui/kind-card/card.tsx'), errors: [{ messageId: 'components' }] },
    { code: 'export const Rows = region("rows", {})', filename: at('components/blocks/rows.region.tsx'), errors: [{ messageId: 'components' }] },
    {
      code: 'export const archiveContact = action(a, b)\nexport const unarchiveContact = action(a, b)',
      filename: at('contacts/update-contact.action.ts'),
      errors: [{ messageId: 'oneAction', data: { expected: 'updateContact' } }],
    },
    { code: 'export const create = action(a, b)', filename: at('contacts/create-contact.action.ts'), errors: [{ messageId: 'oneAction' }] },
    // However it exports them: a second one by its name, one not exported, one by default.
    { code: 'export const twoCases = action(a, b)\nconst extra = action(a, b)\nexport { extra }', filename: at('contacts/two-cases.action.ts'), errors: [{ messageId: 'oneAction' }] },
    { code: 'const twoCases = action(a, b)', filename: at('contacts/two-cases.action.ts'), errors: [{ messageId: 'oneAction' }] },
    { code: 'const twoCases = action(a, b)\nexport { twoCases }', filename: at('contacts/rows.tsx'), errors: [{ messageId: 'actionFile', data: { name: 'twoCases', file: 'two-cases.action.ts' } }] },
    { code: 'export default region("rows", {})', filename: at('contacts/rows.tsx'), errors: [{ messageId: 'regionFile', data: { name: 'it', file: 'rows.region.tsx' } }] },
    { code: 'export const Rows = region("contact-rows", {})', filename: at('contacts/contact-rows.region.tsx'), errors: [{ messageId: 'oneRegion' }] },
    { code: 'export const ContactRows = region("rows", {})', filename: at('contacts/contact-rows.region.tsx'), errors: [{ messageId: 'oneRegion' }] },
    {
      code: 'export const archiveContact = action(a, b)',
      filename: at('contacts/page.tsx'),
      errors: [{ messageId: 'actionFile', data: { name: 'archiveContact', file: 'archive-contact.action.ts' } }],
    },
    { code: 'export const Rows = region("contact-rows", {})', filename: at('contacts/rows.tsx'), errors: [{ messageId: 'regionFile', data: { name: 'Rows', file: 'contact-rows.region.tsx' } }] },
    { code: 'export function RenameDialog() {}', filename: at('contacts/rename-contact.dialog.tsx'), errors: [{ messageId: 'piece', data: { file: '*.dialog.tsx', expected: 'RenameContactDialog' } }] },
    { code: 'import { Row } from "../invoices/row"', filename: at('contacts/contact-row.tsx'), errors: [{ messageId: 'imports' }] },
    { code: 'import { Row } from "./[id]/row"', filename: at('contacts/contact-row.tsx'), errors: [{ messageId: 'imports' }] },
    { code: 'import { Kinds } from "../../blocks/kinds"', filename: at('components/ui/kind-card/kind-card.tsx'), errors: [{ messageId: 'imports' }] },
    { code: 'import { href } from "../../pages.gen"', filename: at('components/ui/kind-card/kind-card.tsx'), errors: [{ messageId: 'imports' }] },
    { code: 'import { Rows } from "../../contacts/contact-row"', filename: at('components/blocks/kinds.tsx'), errors: [{ messageId: 'imports' }] },
  ],
}))

tester.run('page-files: each .tsx says its JSX', asRule(pageFiles), {
  valid: [
    { code: `${PRAGMA}\nexport default page(() => <Page />)`, filename: at('contacts/page.tsx') },
    { code: `// Its frame.\n${PRAGMA}\nexport default layout(() => <Document />)`, filename: at('layout.tsx') },
    { code: 'export const renameContact = action(schema, run)', filename: at('contacts/rename-contact.action.ts') },
    { code: 'export default page(() => <Page />)', filename: at('contacts/contacts.page.test.tsx') },
    { code: 'export function App() { return <div /> }', filename: '/repo/src/contexts/ws/app/app.tsx' },
  ],
  invalid: [
    {
      code: 'export default page(() => <Page />)',
      filename: at('contacts/page.tsx'),
      errors: [{ message: 'contacts/page.tsx must start with /** @jsxImportSource @newt-js/html */: a page is HTML, its JSX @newt-js/html\'s, whatever JSX the backend\'s other .tsx are. eslint --fix writes it, in every page that lacks it.' }],
      output: `${PRAGMA}\nexport default page(() => <Page />)`,
    },
    {
      code: '/** @jsxImportSource react */\nexport function KindCard() {}',
      filename: at('components/ui/kind-card/kind-card.tsx'),
      errors: [{ messageId: 'jsxSource' }],
      output: `${PRAGMA}\n/** @jsxImportSource react */\nexport function KindCard() {}`,
    },
    {
      code: `import { Card } from '@newt-js/ui-basecoat'\n${PRAGMA}\nexport default page(() => <Card />)`,
      filename: at('contacts/page.tsx'),
      errors: [{ messageId: 'jsxSource' }],
      output: `${PRAGMA}\nimport { Card } from '@newt-js/ui-basecoat'\n${PRAGMA}\nexport default page(() => <Card />)`,
    },
  ],
})
