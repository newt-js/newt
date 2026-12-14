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
    { code: 'export function registerWsPages(router) {}', filename: at('ws.pages.ts') },
    { code: 'export const signedIn = guard(() => undefined)', filename: at('signed-in.ts') },
    { code: 'export const ContactsPage = page(() => <Page />)', filename: at('contacts/contacts.page.tsx') },
    { code: 'export function registerContactsPage(page) {}', filename: at('contacts/contacts.page.routes.ts') },
    { code: 'export const ContactRowsRegion = region(\'contact-rows\', {})', filename: at('contacts/contact-rows/contact-rows.region.tsx') },
    { code: 'export const RenameContactAction = action(\'rename-contact\', {})\nexport type Renamed = 1', filename: at('contacts/rename-contact/rename-contact.action.ts') },
    { code: 'const ArchiveContactAction = action(\'archive-contact\', {})\nexport { ArchiveContactAction }', filename: at('contact/archive-contact.action.ts') },
    { code: 'export const renaming = dialog(\'renaming\')\nexport function RenameContactDialog() {}', filename: at('contacts/rename-contact/rename-contact.dialog.tsx') },
    { code: 'export function RenameContactForm() {}', filename: at('contact/rename-contact/rename-contact.form.tsx') },
    { code: 'export function ContactRow() {}', filename: at('contacts/contact-rows/contact-row/contact-row.tsx') },
    // What is under it; what a folder above it holds, in it or in a folder of its own there; and components/.
    { code: 'import { ContactRow } from "./contact-row/contact-row"\nexport const ContactRowsRegion = region("contact-rows", {})', filename: at('contacts/contact-rows/contact-rows.region.tsx') },
    { code: 'import { renaming } from "../../rename-contact/rename-contact.dialog"\nimport { ArchiveContactAction } from "../../../contact/archive-contact.action"', filename: at('contacts/contact-rows/contact-row/contact-row.tsx') },
    { code: 'import { KindCard } from "../../../components/ui/kind-card/kind-card"', filename: at('contacts/create-contact/kind-choice/kind-choice.tsx') },
    { code: 'import { registerContactsPage } from "./contacts/contacts.page.routes"\nexport function registerWsPages() {}', filename: at('ws.pages.ts') },
    { code: 'import { contact } from "../../modules/contact/contact.contract"\nexport const ContactsPage = page(() => <Page />)', filename: at('contacts/contacts.page.tsx') },
    { code: 'import { Badge } from "../../ui/badge/badge"\nexport function KindCard() {}', filename: at('components/ui/kind-card/kind-card.tsx') },
    { code: '', filename: at('components/ui/kind-card/kind-card.css') },
    { code: 'import { KindCard } from "../ui/kind-card/kind-card"', filename: at('components/blocks/kinds.tsx') },
    { code: 'import { Kinds } from "../blocks/kinds"', filename: at('components/layouts/sidebar.tsx') },
    // Its tests, and what is not in pages.
    { code: 'export const a = region("b", {})', filename: at('contacts/contacts.page.test.ts') },
    { code: 'export const a = action(s, r)', filename: '/repo/src/contexts/ws/modules/a/a.ts' },
  ],
  invalid: [
    { code: '', filename: at('contacts/Contacts.tsx'), errors: [{ messageId: 'name', data: { name: 'Contacts.tsx' } }, { messageId: 'folder' }] },
    { code: '', filename: at('[contactId]/contact.page.tsx'), errors: [{ messageId: 'name', data: { name: '[contactId]' } }, { messageId: 'folder' }, { messageId: 'onePage' }] },
    { code: '', filename: at('contacts/rows.jsx'), errors: [{ messageId: 'kind' }] },
    { code: 'export function registerSalesPages() {}', filename: at('sales.pages.ts'), errors: [{ messageId: 'kind' }] },
    { code: 'export function registerPages() {}', filename: at('ws.pages.ts'), errors: [{ messageId: 'piece', data: { file: '<context>.pages.ts', expected: 'registerWsPages' } }] },
    { code: '', filename: at('components/field.tsx'), errors: [{ messageId: 'components' }] },
    { code: '', filename: at('components/ui/kind-card/card.tsx'), errors: [{ messageId: 'components' }] },
    { code: 'export const RowsRegion = region("rows", {})', filename: at('components/blocks/rows.region.tsx'), errors: [{ messageId: 'components' }] },
    // A main piece is named as its folder: each piece a page paints is a folder of its own.
    { code: 'export function ContactRow() {}', filename: at('contacts/contact-row.tsx'), errors: [{ messageId: 'folder', data: { file: 'contacts/contact-row.tsx', kind: '*.tsx', expected: 'contact-row/contact-row.tsx' } }] },
    { code: 'export const ContactRowsRegion = region("contact-rows", {})', filename: at('contacts/contact-rows.region.tsx'), errors: [{ messageId: 'folder' }] },
    {
      code: 'export const ArchiveContactAction = action("archive-contact", {})\nexport const UnarchiveContactAction = action("unarchive-contact", {})',
      filename: at('contact/update-contact.action.ts'),
      errors: [{ messageId: 'oneAction', data: { expected: 'UpdateContactAction', name: 'update-contact' } }],
    },
    { code: 'export const archiveContact = action("archive-contact", {})', filename: at('contact/archive-contact.action.ts'), errors: [{ messageId: 'oneAction' }] },
    { code: 'export const ArchiveContactAction = action("archive", {})', filename: at('contact/archive-contact.action.ts'), errors: [{ messageId: 'oneAction' }] },
    { code: 'const ArchiveContactAction = action("archive-contact", {})', filename: at('contact/archive-contact.action.ts'), errors: [{ messageId: 'oneAction' }] },
    { code: 'export const Rows = region("contact-rows", {})', filename: at('contacts/contact-rows/contact-rows.region.tsx'), errors: [{ messageId: 'oneRegion' }] },
    { code: 'export const Contacts = page(() => <Page />)', filename: at('contacts/contacts.page.tsx'), errors: [{ messageId: 'onePage', data: { expected: 'ContactsPage' } }] },
    {
      code: 'export const ArchiveContactAction = action("archive-contact", {})',
      filename: at('contact/contact.page.tsx'),
      errors: [{ messageId: 'onePage' }, { messageId: 'actionFile', data: { name: 'ArchiveContactAction', file: 'archive-contact.action.ts', expected: 'ArchiveContactAction' } }],
    },
    { code: 'export const RowsRegion = region("contact-rows", {})', filename: at('contacts/contact-rows/contact-rows.tsx'), errors: [{ messageId: 'regionFile', data: { name: 'RowsRegion', file: 'contact-rows.region.tsx', expected: 'ContactRowsRegion' } }] },
    { code: 'export const ContactPage = page(() => <Page />)', filename: at('contact/contact.tsx'), errors: [{ messageId: 'pageFile', data: { name: 'ContactPage', file: 'contact.page.tsx', expected: 'ContactPage' } }] },
    { code: 'export function RenameDialog() {}', filename: at('contacts/rename-contact/rename-contact.dialog.tsx'), errors: [{ messageId: 'piece', data: { file: '*.dialog.tsx', expected: 'RenameContactDialog' } }] },
    { code: 'export function register() {}', filename: at('contacts/contacts.page.routes.ts'), errors: [{ messageId: 'piece', data: { file: '*.page.routes.ts', expected: 'registerContactsPage' } }] },
    // Never what is inside another branch.
    { code: 'import { ContactSheetRegion } from "../../contact/contact-sheet/contact-sheet.region"\nexport const ContactRowsRegion = region("contact-rows", {})', filename: at('contacts/contact-rows/contact-rows.region.tsx'), errors: [{ messageId: 'imports' }] },
    { code: 'import { KindChoice } from "../create-contact/kind-choice/kind-choice"\nexport const ContactRowsRegion = region("contact-rows", {})', filename: at('contacts/contact-rows/contact-rows.region.tsx'), errors: [{ messageId: 'imports' }] },
    { code: 'import { Kinds } from "../../blocks/kinds"', filename: at('components/ui/kind-card/kind-card.tsx'), errors: [{ messageId: 'imports' }] },
    { code: 'import { Rows } from "../../contacts/contact-row/contact-row"', filename: at('components/blocks/kinds.tsx'), errors: [{ messageId: 'imports' }] },
  ],
}))

tester.run('page-files: each .tsx says its JSX', asRule(pageFiles), {
  valid: [
    { code: `${PRAGMA}\nexport const ContactsPage = page(() => <Page />)`, filename: at('contacts/contacts.page.tsx') },
    { code: `// Its frame.\n${PRAGMA}\nexport function Shell() {}`, filename: at('components/layouts/shell.tsx') },
    { code: 'export const RenameContactAction = action("rename-contact", {})', filename: at('contacts/rename-contact/rename-contact.action.ts') },
    { code: 'export default page(() => <Page />)', filename: at('contacts/contacts.page.test.tsx') },
    { code: 'export function App() { return <div /> }', filename: '/repo/src/contexts/ws/app/app.tsx' },
  ],
  invalid: [
    {
      code: 'export const ContactsPage = page(() => <Page />)',
      filename: at('contacts/contacts.page.tsx'),
      errors: [{ message: 'contacts/contacts.page.tsx must start with /** @jsxImportSource @newt-js/html */: a page is HTML, its JSX @newt-js/html\'s, whatever JSX the backend\'s other .tsx are. eslint --fix writes it, in every page that lacks it.' }],
      output: `${PRAGMA}\nexport const ContactsPage = page(() => <Page />)`,
    },
    {
      code: '/** @jsxImportSource react */\nexport function KindCard() {}',
      filename: at('components/ui/kind-card/kind-card.tsx'),
      errors: [{ messageId: 'jsxSource' }],
      output: `${PRAGMA}\n/** @jsxImportSource react */\nexport function KindCard() {}`,
    },
  ],
})
