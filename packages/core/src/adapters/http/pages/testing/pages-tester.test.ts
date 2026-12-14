import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
import { MemoryCluster }  from '../../../../application/cluster/memory-cluster/memory-cluster'
import { MemoryDatabase } from '../../../database/memory/memory-database/memory-database'
import { names }          from './fixtures/names-pages/names-pages'

test('a tester opens a page, paints a region with its signals, and says what is not a page', async () => {
  const { pages, RowsRegion } = await names(new MemoryDatabase())

  expect(await pages.open('/names')).toBe(`<h1>Names</h1><ul id="rows" data-on:newt-repaint__window="evt.detail.region === 'rows' &amp;&amp; @get('/app/names/rows?' + (el.dataset.pinned ?? '') + (evt.detail.key &amp;&amp; el.querySelector('[data-item]:not([data-item=&quot;' + CSS.escape(evt.detail.key) + '&quot;])') ? '&amp;key=' + encodeURIComponent(evt.detail.key) + (el.querySelector('[data-item=&quot;' + CSS.escape(evt.detail.key) + '&quot;]') ? '&amp;present' : '') : ''))"><li>Ana</li></ul>`)
  expect(await pages.region(RowsRegion, { search: 'zz' })).toStartWith('<ul id="rows"')
  expect((await pages.answer('/nowhere')).status).toBe(404)
  await expect(pages.open('/nowhere')).rejects.toThrow('/nowhere answers 404')
})

test('a tester sends an action as its form does, and reads its errors by field and the signals it sets', async () => {
  const { pages, AddNameAction } = await names(new MemoryDatabase())

  const refused = await pages.action(AddNameAction, { name: ' ' })
  expect([refused.status, refused.errors]).toEqual([200, { name: 'Escribe un nombre' }])
  const done = await pages.action(AddNameAction, { name: 'Luis' }, { done: { adding: false } })
  expect([done.errors, done.signals]).toEqual([{}, { adding: false }])
  expect((await pages.action(AddNameAction, { name: ' ' }, { form: false })).status).toBe(400)
})

test('a tester keeps a page open, and says which regions it is told to paint again', async () => {
  const { pages, AddNameAction } = await names(new MemoryDatabase())
  const live = await pages.live('/names')

  await pages.action(AddNameAction, { name: 'Eva' }, { form: false })
  expect(await live.repainted()).toEqual(['rows'])
  await expect(live.repainted(50)).rejects.toThrow('/names was told to paint nothing again in 50 ms')
  live.close()
})

test('a page open on one instance is told to paint again what an action does on another', async () => {
  const cluster = new MemoryCluster()
  const one = await names(new MemoryDatabase(), cluster)
  const other = await names(new MemoryDatabase(), cluster)
  const live = await other.pages.live('/names')

  await one.pages.action(one.AddNameAction, { name: 'Eva' }, { form: false })
  expect(await live.repainted()).toEqual(['rows'])
  live.close()
})

test('a page open is told to paint its regions again whole once its instance may have missed events', async () => {
  const told: (() => void)[] = []
  const cluster = new class extends MemoryCluster {
    override subscribe(channel: string, listener: (message: string) => void, missed?: () => void): () => void {
      if (missed) {
        told.push(missed)
      }
      return super.subscribe(channel, listener)
    }
  }()
  const { pages } = await names(new MemoryDatabase(), cluster)
  const live = await pages.live('/names')

  for (const missed of told) {
    missed()
  }
  expect(await live.repainted()).toEqual(['rows'])
  live.close()
})
