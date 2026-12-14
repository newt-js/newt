import { afterEach }      from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
import { ValkeyCluster }  from '../../../cluster/valkey/valkey-cluster/valkey-cluster'
import { MemoryDatabase } from '../../../database/memory/memory-database/memory-database'
import { names }          from './fixtures/names-pages/names-pages'

const url = process.env.VALKEY_URL

if (!url) {
  test.skip('pages on several instances run against a Valkey: set VALKEY_URL', () => {})
} else {
  const opened: ValkeyCluster[] = []

  afterEach(async () => {
    await Promise.all(opened.splice(0).map(cluster => cluster.close()))
  })

  test('a page open on one instance is told to paint again what an action does on another, through Valkey', async () => {
    const [here, there] = [new ValkeyCluster(url), new ValkeyCluster(url)]
    opened.push(here, there)
    const one = await names(new MemoryDatabase(), here)
    const other = await names(new MemoryDatabase(), there)
    const live = await other.pages.live('/names')
    await Bun.sleep(50)

    await one.pages.action(one.AddNameAction, { name: 'Eva' }, { form: false })

    expect(await live.repainted()).toEqual(['rows'])
    live.close()
  })
}
