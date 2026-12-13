import { asRule }      from '../../testing/testing'
import { tester }      from '../../testing/testing'
import { pageSignals } from './page-signals'

const PAGE = '/repo/src/contexts/ws/pages/contacts/contacts.page.tsx'

tester.run('page-signals', asRule(pageSignals), {
  valid: [
    { code: '<Button {...on("click", set(createContact, { kind: "person" }))}>a</Button>', filename: PAGE },
    { code: '<Stack data-show={signal(createContact, "kind")}>a</Stack>', filename: PAGE },
    { code: '<Input bind={field(ContactRows, "search")} />', filename: PAGE },
    { code: '<Button {...on("click", creating.open)}>a</Button>', filename: PAGE },
    { code: '<Text>Cuesta $5</Text>', filename: PAGE },
    // Outside pages, and in a page's tests, written as they are.
    { code: '<div data-show="$open" data-bind:name />', filename: '/repo/src/contexts/ws/components/x.tsx' },
    { code: 'expect(html).toContain(\'<div data-show="$open">\')', filename: '/repo/src/contexts/ws/pages/contacts/contacts.page.test.ts' },
  ],
  invalid: [
    { code: '<div data-show="$kind" />', filename: PAGE, errors: [{ messageId: 'dollar', data: { signal: '$kind' } }] },
    { code: '<div data-show={`!$createContact.kind`} />', filename: PAGE, errors: [{ messageId: 'dollar', data: { signal: '$createContact.kind' } }] },
    { code: '<button data-on:click={`$renameContact.id = ${id}`} />', filename: PAGE, errors: [{ messageId: 'dollar' }] },
    { code: 'const props = on("click", "$open = true")', filename: '/repo/src/contexts/ws/pages/contacts/kind-card.tsx', errors: [{ messageId: 'dollar' }] },
    { code: '<input data-bind:newName />', filename: PAGE, errors: [{ messageId: 'bind', data: { attribute: 'data-bind:newName' } }] },
    { code: '<input data-bind="search" />', filename: PAGE, errors: [{ messageId: 'bind' }] },
    { code: '<form data-signals={{ kind: "" }} />', filename: PAGE, errors: [{ messageId: 'signals' }] },
    { code: '<form data-signals:open="false" />', filename: PAGE, errors: [{ messageId: 'signals' }] },
  ],
})
