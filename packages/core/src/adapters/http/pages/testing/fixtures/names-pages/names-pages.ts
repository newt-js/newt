import { Html }             from '@newt-js/html'
import { z }                from 'zod'
// --------------------------------------------------------
import type { Cluster }     from '../../../../../../application/cluster/cluster'
import { MemoryCluster }    from '../../../../../../application/cluster/memory-cluster/memory-cluster'
import { BoundedContext }   from '../../../../../../application/context/bounded-context/bounded-context'
import { ContextBase }      from '../../../../../../application/context/context-base/context-base'
import type { Database }    from '../../../../../../application/database/database'
import { Platform }         from '../../../../../../application/platform/platform/platform'
import { Module }           from '../../../../../../domain/module/module/module'
import type { ActionProps } from '../../../action/action'
import { action }           from '../../../action/action'
import { page }             from '../../../page/page'
import { pagesAt }          from '../../../pages-at/pages-at'
import type { RegionProps } from '../../../region/region'
import { region }           from '../../../region/region'
import { pagesTester }      from '../../pages-tester'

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

/**
 * The pages of a list of names: a page with a region of them, and an action that adds one, in a context of its own, on
 * the database given; on the cluster given, as one of its instances.
 */
export async function names(database: Database, cluster: Cluster = new MemoryCluster()) {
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
  const context = new Names_Context(new ContextBase({ name: 'names', platform: new Platform({ cluster }), database }))
  const router = await pagesAt(import.meta.dir, '/app', { context })
  const names = router.group('/names')
  names.get('', NamesPage)
  names.get('/rows', RowsRegion)
  names.post('', AddNameAction)
  return { pages: pagesTester(router), AddNameAction, RowsRegion }
}
