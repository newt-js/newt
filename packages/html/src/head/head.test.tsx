/** @jsxImportSource @newt-js/html */
import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { Head }   from './head'

test('a head has its title, its stylesheet and Datastar, and whatever else it is given', async () => {
  const head = await <Head title="Contablio" stylesheet="/_newt/styles/a1.css" datastar="/_newt/datastar@1.0.5.js"><meta name="robots" content="noindex" /></Head>

  expect(head.toString()).toBe('<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Contablio</title><link rel="stylesheet" href="/_newt/styles/a1.css"><script type="module" src="/_newt/datastar@1.0.5.js"></script><meta name="robots" content="noindex"></head>')
})

test('without a stylesheet, a head links none', async () => {
  const head = await <Head title="Contablio" datastar="/_newt/datastar@1.0.5.js" />

  expect(head.toString()).not.toContain('stylesheet')
})

test('with live, a head opens the page\'s live stream as it loads, kept open while it is hidden; without it, none', async () => {
  const head = await <Head title="Contablio" datastar="/_newt/datastar@1.0.5.js" live="/app/_newt/live/contacts" />

  expect(head.toString()).toContain('<meta name="newt-live" data-init="@get(&#39;/app/_newt/live/contacts&#39;, { openWhenHidden: true })">')
  expect((await <Head title="Contablio" datastar="/_newt/datastar@1.0.5.js" />).toString()).not.toContain('newt-live')
})
