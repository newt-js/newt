import { mkdirSync }       from 'node:fs'
import { mkdtempSync }     from 'node:fs'
import { writeFileSync }   from 'node:fs'
import { tmpdir }          from 'node:os'
import { join }            from 'node:path'
// --------------------------------------------------------
import { asRule }          from '../../testing/testing'
import { tester }          from '../../testing/testing'
import { pageComposition } from './page-composition'

const PAGE = '/repo/src/contexts/ws/pages/contacts/contacts.page.tsx'

/** A page whose folder holds a stylesheet of its own. */
const STYLED = join(mkdtempSync(join(tmpdir(), 'newt-composition-')), 'src/contexts/ws/pages/contacts')
mkdirSync(STYLED, { recursive: true })
writeFileSync(join(STYLED, 'contacts.css'), '.contacts { gap: 1rem }')

tester.run('page-composition', asRule(pageComposition), {
  valid: [
    { code: '<Card title="Contactos"><Stack gap={4}><Button variant="ghost">a</Button></Stack></Card>', filename: PAGE },
    { code: '<><KindCard kind="person" /><Form action={x}>a</Form></>', filename: PAGE },
    { code: '<Grid columns={2} data-show={signal(x, "kind")}>a</Grid>', filename: PAGE },
    // A context's own component is HTML with its styles; a test says what is painted; outside pages, anything.
    { code: 'import "./kind-card.css"\n<button class="kind-card"><span>a</span></button>', filename: '/repo/src/contexts/ws/pages/components/ui/kind-card/kind-card.tsx' },
    { code: 'expect(html).toContain(<div class="a" />)', filename: '/repo/src/contexts/ws/pages/contacts/contacts.page.test.tsx' },
    { code: '<div class="a" />', filename: '/repo/src/contexts/ws/components/a.tsx' },
  ],
  invalid: [
    { code: '<div>a</div>', filename: PAGE, errors: [{ messageId: 'element', data: { element: 'div' } }] },
    { code: '<Stack><button type="button">a</button></Stack>', filename: PAGE, errors: [{ messageId: 'element', data: { element: 'button' } }] },
    { code: '<Stack class="contacts">a</Stack>', filename: PAGE, errors: [{ messageId: 'styling', data: { attribute: 'class' } }] },
    { code: '<Button style="color: red">a</Button>', filename: PAGE, errors: [{ messageId: 'styling', data: { attribute: 'style' } }] },
    { code: '<Button className="x">a</Button>', filename: PAGE, errors: [{ messageId: 'styling', data: { attribute: 'className' } }] },
    { code: '<Stack data-style:color="\'red\'" data-class:btn="true" data-attr:style="\'x\'">a</Stack>', filename: PAGE, errors: [{ messageId: 'styling' }, { messageId: 'styling' }, { messageId: 'styling' }] },
    { code: '<Stack data-class="{ btn: true }">a</Stack>', filename: PAGE, errors: [{ messageId: 'styling', data: { attribute: 'data-class' } }] },
    { code: '<Stack>{new Html(\'<div class="btn">\')}</Stack>', filename: PAGE, errors: [{ messageId: 'rawHtml', data: { call: 'new Html(…)' } }] },
    { code: '<Stack>{raw(\'<b>a</b>\')}</Stack>', filename: PAGE, errors: [{ messageId: 'rawHtml', data: { call: 'raw(…)' } }] },
    { code: 'import "./contacts.css"', filename: PAGE, errors: [{ messageId: 'stylesheet', data: { source: './contacts.css' } }] },
    { code: 'import "basecoat-css/all"', filename: PAGE, errors: [{ messageId: 'basecoat' }] },
    { code: 'export const a = 1', filename: join(STYLED, 'contacts.page.tsx'), errors: [{ messageId: 'cssFile', data: { file: 'contacts.css' } }] },
  ],
})
