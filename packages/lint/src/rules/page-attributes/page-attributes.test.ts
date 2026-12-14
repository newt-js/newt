import { asRule }         from '../../testing/testing'
import { tester }         from '../../testing/testing'
import { pageAttributes } from './page-attributes'

const PAGE = '/repo/src/contexts/ws/pages/contacts/contacts.page.tsx'
const UI = '/repo/src/contexts/ws/pages/components/ui/kind-card/kind-card.tsx'

tester.run('page-attributes', asRule(pageAttributes), {
  valid: [
    { code: '<Button {...on("click", creating.open)}>a</Button>', filename: PAGE },
    { code: '<button class="kind-card" data-on:click="a" data-on:newt-repaint__window="b" />', filename: UI },
    { code: '<label for="name" />', filename: UI },
    { code: 'import { on } from "@newt-js/html"', filename: PAGE },
    // Outside pages, and in their tests.
    { code: '<div className="a" onClick={b} />', filename: '/repo/src/front/app.tsx' },
    { code: 'const [a] = useState(1)', filename: '/repo/src/contexts/ws/pages/contacts/contacts.page.test.tsx' },
  ],
  invalid: [
    { code: '<button className="a" />', filename: UI, errors: [{ messageId: 'reactProp', data: { prop: 'className', instead: 'class' } }] },
    { code: '<label htmlFor="a" />', filename: UI, errors: [{ messageId: 'reactProp', data: { prop: 'htmlFor', instead: 'for' } }] },
    { code: '<Button onClick={() => go()}>a</Button>', filename: PAGE, errors: [{ messageId: 'event', data: { prop: 'onClick', event: 'click' } }] },
    { code: 'import { useState } from "react"', filename: PAGE, errors: [{ messageId: 'react', data: { source: 'react' } }] },
    { code: 'const [open, setOpen] = useState(false)', filename: UI, errors: [{ messageId: 'hook', data: { hook: 'useState' } }] },
    {
      code: '<input data-bind:newName />',
      filename: UI,
      errors: [{ messageId: 'casing', data: { attribute: 'data-bind:newName', lowered: 'data-bind:newname', kebab: 'data-bind:new-name' } }],
    },
    { code: '<div data-on:newtRepaint__window="a" />', filename: UI, errors: [{ messageId: 'casing' }] },
  ],
})
