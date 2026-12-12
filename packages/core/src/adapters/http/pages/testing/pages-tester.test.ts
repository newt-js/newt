import { afterEach }      from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { mkdtemp }        from 'node:fs/promises'
import { rm }             from 'node:fs/promises'
import { tmpdir }         from 'node:os'
import { join }           from 'node:path'
// --------------------------------------------------------
import { MemoryCluster }  from '../../../../application/cluster/memory-cluster/memory-cluster'
import { BoundedContext } from '../../../../application/context/bounded-context/bounded-context'
import { ContextBase }    from '../../../../application/context/context-base/context-base'
import { Platform }       from '../../../../application/platform/platform/platform'
import { Module }         from '../../../../domain/module/module/module'
import { MemoryDatabase } from '../../../database/memory/memory-database/memory-database'
import { pagesAt }        from '../pages-at/pages-at'
import { pagesTester }    from './pages-tester'

const folders: string[] = []

afterEach(async () => {
  for (const each of folders.splice(0)) {
    await rm(each, { recursive: true })
  }
})

/** The pages of a list of names: a page with a region of them, and an action that adds one, in a context of its own. */
async function names() {
  const folder = await mkdtemp(join(tmpdir(), 'newt-tester-'))
  folders.push(folder)
  const imports = [
    `import { region } from ${JSON.stringify(join(import.meta.dir, '../region/region'))}`,
    `import { action } from ${JSON.stringify(join(import.meta.dir, '../action/action'))}`,
    `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
    `import { z } from ${JSON.stringify(Bun.resolveSync('zod', import.meta.dir))}`,
  ]
  await Bun.write(join(folder, 'names/rows.region.ts'), [...imports,
    'export const Rows = region("rows", { on: ["name.*"], signals: z.object({ search: z.string().default("") }),',
    '  render: async ({ search }, { modules }) => new Html(`<ul>${modules.names.list(search).map(each => `<li>${each}</li>`).join("")}</ul>`) })',
  ].join('\n'))
  await Bun.write(join(folder, 'names/add-name.action.ts'), [...imports,
    'export const addName = action(z.object({ name: z.string().trim().min(1, "Escribe un nombre") }), ({ name }, { modules }) => modules.names.add(name))',
  ].join('\n'))
  await Bun.write(join(folder, 'names/page.tsx'), 'import { Rows } from "./rows.region"\nexport default async () => `<h1>Names</h1>${await Rows({})}`\n')
  class Names_Module extends Module {
    private readonly all = ['Ana']
    constructor(private readonly base: ContextBase) {
      super('names', base.useCaseRunner)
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
  const context = new Names_Context(new ContextBase({ name: 'names', platform: new Platform({ cluster: new MemoryCluster() }), database: new MemoryDatabase() }))
  const pages = pagesTester(await pagesAt(folder, '/app', { context }))
  const { addName } = await import(join(folder, 'names/add-name.action.ts')) as { addName: Parameters<typeof pages.action>[0] }
  const { Rows } = await import(join(folder, 'names/rows.region.ts')) as { Rows: Parameters<typeof pages.region>[0] }
  return { pages, addName, Rows }
}

test('a tester opens a page, paints a region with its signals, and says what is not a page', async () => {
  const { pages, Rows } = await names()

  expect(await pages.open('/names')).toBe(`<h1>Names</h1><ul id="rows" data-on:newt-repaint__window="evt.detail.region === 'rows' &amp;&amp; @get('/app/_newt/regions/rows?' + (el.dataset.pinned ?? '') + (evt.detail.key &amp;&amp; el.querySelector('[data-item]:not([data-item=&quot;' + evt.detail.key + '&quot;])') ? '&amp;key=' + evt.detail.key + (el.querySelector('[data-item=&quot;' + evt.detail.key + '&quot;]') ? '&amp;present' : '') : ''))"><li>Ana</li></ul>`)
  expect(await pages.region(Rows, { search: 'zz' })).toStartWith('<ul id="rows"')
  expect((await pages.answer('/nowhere')).status).toBe(404)
  await expect(pages.open('/nowhere')).rejects.toThrow('/nowhere answers 404')
})

test('a tester sends an action as its form does, and reads its errors by field and the signals it sets', async () => {
  const { pages, addName } = await names()

  const refused = await pages.action(addName, { name: ' ' })
  expect([refused.status, refused.errors]).toEqual([200, { name: 'Escribe un nombre' }])
  const done = await pages.action(addName, { name: 'Luis' }, { done: { adding: false } })
  expect([done.errors, done.signals]).toEqual([{}, { adding: false }])
  expect((await pages.action(addName, { name: ' ' }, { form: false })).status).toBe(400)
})

test('a tester keeps a page open, and says which regions it is told to paint again', async () => {
  const { pages, addName } = await names()
  const live = await pages.live('/names')

  await pages.action(addName, { name: 'Eva' }, { form: false })
  expect(await live.repainted()).toEqual(['rows'])
  await expect(live.repainted(50)).rejects.toThrow('/names was told to paint nothing again in 50 ms')
  live.close()
})
