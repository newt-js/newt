import { Html }             from '@newt-js/html'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { z }                from 'zod'
// --------------------------------------------------------
import { MemoryCluster }    from '../../../../application/cluster/memory-cluster/memory-cluster'
import { BoundedContext }   from '../../../../application/context/bounded-context/bounded-context'
import { ContextBase }      from '../../../../application/context/context-base/context-base'
import { Platform }         from '../../../../application/platform/platform/platform'
import { Module }           from '../../../../domain/module/module/module'
import { MemoryDatabase }   from '../../../database/memory/memory-database/memory-database'
import type { ActionProps } from '../action/action'
import { action }           from '../action/action'
import { page }             from '../page/page'
import { pagesAt }          from '../pages-at/pages-at'
import type { RegionProps } from '../region/region'
import { region }           from '../region/region'
import { pagesTester }      from './pages-tester'

class Names_Module extends Module {
  private readonly all = ['Ana']
  constructor(private readonly base: ContextBase) {
    super('names', base)
  }

  list = (search: string) => this.all.filter(each => each.toLowerCase().includes(search))
  add = async (name: string) => {
    this.all.push(name)
    await this.base.bus.publish({ name: 'name.added', payload: { name }, occurredAt: new Date().toISOString() })
  }
}

class Names_Context extends BoundedContext {
  constructor(base: ContextBase) {
    super('names', base, { names: new Names_Module(base) })
  }
}

type Modules = { names: Names_Module }

/** The pages of a list of names: a page with a region of them, and an action that adds one, in a context of its own. */
async function names() {
  const RowsRegion = region('rows', {
    on: ['name.*'],
    signals: z.object({ search: z.string().default('') }),
    render: ({ search }, { modules }: RegionProps<Modules>) => new Html(`<ul>${modules.names.list(search).map(each => `<li>${each}</li>`).join('')}</ul>`),
  })
  const AddNameAction = action('add-name', {
    input: z.object({ name: z.string().trim().min(1, 'Escribe un nombre') }),
    run: ({ name }, { modules }: ActionProps<Modules>) => modules.names.add(name),
  })
  const NamesPage = page(async () => new Html(`<h1>Names</h1>${await RowsRegion({})}`))
  const context = new Names_Context(new ContextBase({ name: 'names', platform: new Platform({ cluster: new MemoryCluster() }), database: new MemoryDatabase() }))
  const router = await pagesAt(import.meta.dir, '/app', { context })
  const names = router.group('/names')
  names.get('', NamesPage)
  names.get('/rows', RowsRegion)
  names.post('', AddNameAction)
  return { pages: pagesTester(router), AddNameAction, RowsRegion }
}

test('a tester opens a page, paints a region with its signals, and says what is not a page', async () => {
  const { pages, RowsRegion } = await names()

  expect(await pages.open('/names')).toBe(`<h1>Names</h1><ul id="rows" data-on:newt-repaint__window="evt.detail.region === 'rows' &amp;&amp; @get('/app/names/rows?' + (el.dataset.pinned ?? '') + (evt.detail.key &amp;&amp; el.querySelector('[data-item]:not([data-item=&quot;' + CSS.escape(evt.detail.key) + '&quot;])') ? '&amp;key=' + encodeURIComponent(evt.detail.key) + (el.querySelector('[data-item=&quot;' + CSS.escape(evt.detail.key) + '&quot;]') ? '&amp;present' : '') : ''))"><li>Ana</li></ul>`)
  expect(await pages.region(RowsRegion, { search: 'zz' })).toStartWith('<ul id="rows"')
  expect((await pages.answer('/nowhere')).status).toBe(404)
  await expect(pages.open('/nowhere')).rejects.toThrow('/nowhere answers 404')
})

test('a tester sends an action as its form does, and reads its errors by field and the signals it sets', async () => {
  const { pages, AddNameAction } = await names()

  const refused = await pages.action(AddNameAction, { name: ' ' })
  expect([refused.status, refused.errors]).toEqual([200, { name: 'Escribe un nombre' }])
  const done = await pages.action(AddNameAction, { name: 'Luis' }, { done: { adding: false } })
  expect([done.errors, done.signals]).toEqual([{}, { adding: false }])
  expect((await pages.action(AddNameAction, { name: ' ' }, { form: false })).status).toBe(400)
})

test('a tester keeps a page open, and says which regions it is told to paint again', async () => {
  const { pages, AddNameAction } = await names()
  const live = await pages.live('/names')

  await pages.action(AddNameAction, { name: 'Eva' }, { form: false })
  expect(await live.repainted()).toEqual(['rows'])
  await expect(live.repainted(50)).rejects.toThrow('/names was told to paint nothing again in 50 ms')
  live.close()
})
