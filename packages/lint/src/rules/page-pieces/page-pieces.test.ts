import { asRule }     from '../../testing/testing'
import { tester }     from '../../testing/testing'
import { pagePieces } from './page-pieces'

const at = (file: string) => `/repo/src/contexts/ws/pages/${file}`

tester.run('page-pieces', asRule(pagePieces), {
  valid: [
    { code: 'export function ContactRow({ contact }) { return <Row>{contact.name}</Row> }', filename: at('contacts/contact-row.tsx') },
    { code: 'export const Rows = region("rows", { render: async (s, { modules: { contact } }) => (await contact.paginate({})).items })', filename: at('contacts/rows.region.tsx') },
    { code: 'export const ContactsPage = page(async ({ modules }) => <Card>{(await modules.contact.get("1")).name}</Card>)', filename: at('contacts/contacts.page.tsx') },
    { code: 'export const createContact = action("a", { input: s, run: (input, { modules: { contact } }) => contact.create(input)})', filename: at('contacts/create-contact.action.ts') },
    { code: 'export const a = action("a", { input: s, run: async (input, props) => { await props.modules.contact.update(input) }})', filename: at('contacts/a.action.ts') },
    { code: 'export const R = region("r", { render: async (s, { modules }) => { const { contact } = modules; return contact.paginate({}) } })', filename: at('contacts/r.region.tsx') },
    { code: 'import type { Ws_Context } from "../../ws.context"', filename: at('components/blocks/rows.tsx') },
    // A layout and a guard frame and guard, and tests do as they need.
    { code: 'export const signedIn = guard(async ({ modules }) => (await modules.session.get()) ? undefined : null)', filename: at('signed-in.ts') },
    { code: 'test("a", async () => { await contacts.create({}) })', filename: at('contacts/contacts.page.test.ts') },
  ],
  invalid: [
    { code: 'export function Rows({ modules }) { return modules }', filename: at('contacts/rows.tsx'), errors: [{ messageId: 'componentData', data: { what: 'it takes modules' } }] },
    { code: 'export function Rows(props) { return props.modules }', filename: at('components/blocks/rows.tsx'), errors: [{ messageId: 'componentData', data: { what: 'it reads modules' } }] },
    { code: 'export async function Rows() { return await load() }', filename: at('contacts/rename-contact.dialog.tsx'), errors: [{ messageId: 'componentData', data: { what: 'it awaits' } }] },
    { code: 'export function Rows() { return fetch("/a") }', filename: at('contacts/rows.tsx'), errors: [{ messageId: 'componentData', data: { what: 'it fetches' } }] },
    {
      code: 'export const a = action("a", { input: s, run: async (input, { modules: { contact, invoice } }) => { await contact.create(input); await invoice.update(input) }})',
      filename: at('contacts/a.action.ts'),
      errors: [{ messageId: 'oneUseCase', data: { calls: 'create(), update()' } }],
    },
    {
      code: 'export const ContactsPage = page(async ({ modules: { contact } }) => { await contact.update({}); return <Card /> })',
      filename: at('contacts/contacts.page.tsx'),
      errors: [{ messageId: 'pageChanges', data: { call: 'update()' } }],
    },
    { code: 'export const R = region("r", { render: async (s, props) => props.modules.contact.archive("1") })', filename: at('contacts/r.region.tsx'), errors: [{ messageId: 'pageChanges' }] },
    // However it names them again: an alias, a part taken apart, a use case named by an expression.
    { code: 'export const R = region("r", { render: async (s, props) => { const m = props.modules; return m.contact.create({}) } })', filename: at('contacts/r.region.tsx'), errors: [{ messageId: 'pageChanges', data: { call: 'create()' } }] },
    { code: 'export const R = region("r", { render: async (s, props) => { const { contact } = props.modules; return contact.update({}) } })', filename: at('contacts/r.region.tsx'), errors: [{ messageId: 'pageChanges' }] },
    { code: 'export const ContactsPage = page(async ({ modules: m }) => { const { update } = m.contact; await update({}) })', filename: at('contacts/contacts.page.tsx'), errors: [{ messageId: 'pageChanges', data: { call: 'update()' } }] },
    { code: 'export const ContactsPage = page(async ({ modules }) => { const c = modules.contact; await c[verb]({}) })', filename: at('contacts/contacts.page.tsx'), errors: [{ messageId: 'pageChanges', data: { call: 'A use case named by an expression' } }] },
    {
      code: 'export const a = action("a", { input: s, run: async (input, { modules }) => { const c = modules.contact; await c.update(input); await c["update"](input); await c.create(input) }})',
      filename: at('contacts/a.action.ts'),
      errors: [{ messageId: 'oneUseCase', data: { calls: 'update(), update(), create()' } }],
    },
    { code: 'export function Rows({ rows }) { return rows.then(each => each) }', filename: at('contacts/rows.tsx'), errors: [{ messageId: 'componentData', data: { what: 'it waits for a promise' } }] },
    { code: 'import { Ws_Context } from "../../ws.context"', filename: at('components/blocks/rows.tsx'), errors: [{ messageId: 'componentData', data: { what: 'it imports ../../ws.context' } }] },
  ],
})
