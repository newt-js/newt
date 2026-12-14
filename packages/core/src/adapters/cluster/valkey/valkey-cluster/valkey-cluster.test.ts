import { RedisClient }             from 'bun'
import { afterEach }               from 'bun:test'
import { describe }                from 'bun:test'
import { expect }                  from 'bun:test'
import { test }                    from 'bun:test'
// --------------------------------------------------------
import { describeClusterContract } from '../../../../application/cluster/contract/describe-cluster-contract/describe-cluster-contract'
import { ContextBase }             from '../../../../application/context/context-base/context-base'
import { Platform }                from '../../../../application/platform/platform/platform'
import { MemoryDatabase }          from '../../../database/memory/memory-database/memory-database'
import { ValkeyCluster }           from './valkey-cluster'

const url = process.env.VALKEY_URL

if (!url) {
  test.skip('ValkeyCluster runs against a Valkey: set VALKEY_URL', () => {})
} else {
  describeClusterContract('ValkeyCluster', {
    open: async () => new ValkeyCluster(url),
    close: cluster => (cluster as ValkeyCluster).close(),
  })

  describe('ValkeyCluster', () => {
    const opened: ValkeyCluster[] = []
    const open = () => {
      const cluster = new ValkeyCluster(url)
      opened.push(cluster)
      return cluster
    }

    afterEach(async () => {
      await Promise.all(opened.splice(0).map(cluster => cluster.close()))
    })

    test('two instances share their counters and hear each other', async () => {
      const here = open()
      const there = open()
      const key = `test:${crypto.randomUUID()}`
      const heard: string[] = []
      there.subscribe(key, message => void heard.push(message))
      await Bun.sleep(50)

      await here.increment(key, 2, 60_000)
      await here.publish(key, '{"from":"here"}')
      await Bun.sleep(50)

      expect(await there.count(key)).toBe(2)
      expect(heard).toEqual(['{"from":"here"}'])
    })

    test("a context's broadcast subscriptions run once on each of its instances", async () => {
      const context = `shop${crypto.randomUUID().replaceAll('-', '')}`
      const [here, there] = [open(), open()].map(cluster => new ContextBase({ name: context, platform: new Platform({ cluster }), database: new MemoryDatabase() }))
      const seen: string[] = []
      here!.bus.subscribe('order.placed', each => void seen.push(`here ${each.id}`), { strategy: 'broadcast' })
      there!.bus.subscribe('order.placed', each => void seen.push(`there ${each.id}`), { strategy: 'broadcast' })
      await Bun.sleep(50)

      await here!.bus.publish({ id: 'e1', name: 'order.placed', payload: {}, occurredAt: '' })
      const since = Date.now()
      while (seen.length < 2 && Date.now() - since < 3000) {
        await Bun.sleep(10)
      }
      await Promise.all([here!.close(), there!.close()])
      await Bun.sleep(50)

      expect(seen.sort()).toEqual(['here e1', 'there e1'])
    })

    test('hears the clusters on its database only, though Valkey shares its channels across them', async () => {
      const on = (database: number) => {
        const at = new URL(url)
        at.pathname = `/${database}`
        const cluster = new ValkeyCluster(at.href)
        opened.push(cluster)
        return cluster
      }
      const [first, second, again, zero] = [on(11), on(12), on(11), on(0)]
      const channel = `test:${crypto.randomUUID()}`
      const heard: string[] = []
      second.subscribe(channel, message => void heard.push(`12 ${message}`))
      again.subscribe(channel, message => void heard.push(`11 ${message}`))
      zero.subscribe(channel, message => void heard.push(`0 ${message}`))
      await Bun.sleep(50)

      await first.publish(channel, 'from 11')
      await zero.publish(channel, 'from 0')
      await Bun.sleep(50)

      expect(heard.sort()).toEqual(['0 from 0', '11 from 11'])
    })

    test('a channel heard before its connection drops is heard again once it reconnects', async () => {
      const cluster = open()
      const admin = new RedisClient(url)
      const channel = `test:${crypto.randomUUID()}`
      const heard: string[] = []
      const pubsubIds = async () => [...String(await admin.send('CLIENT', ['LIST', 'TYPE', 'pubsub'])).matchAll(/id=(\d+)/g)].map(found => found[1]!)
      const before = await pubsubIds()
      cluster.subscribe(channel, () => void heard.push('before'))
      await cluster.publish(channel)
      await Bun.sleep(50)

      for (const id of (await pubsubIds()).filter(id => !before.includes(id))) {
        await admin.send('CLIENT', ['KILL', 'ID', id])
      }
      cluster.subscribe(channel, () => void heard.push('after'))
      const since = Date.now()
      while (!heard.includes('after') && Date.now() - since < 3000) {
        await cluster.publish(channel)
        await Bun.sleep(50)
      }
      admin.close()

      expect(heard).toContain('after')
      expect(heard.filter(who => who === 'before').length).toBeGreaterThan(1)
    })

    test('says a listener may have missed messages once its connection comes back, never on the first one', async () => {
      const cluster = open()
      const admin = new RedisClient(url)
      const channel = `test:${crypto.randomUUID()}`
      const missed: string[] = []
      const heard: string[] = []
      const pubsubIds = async () => [...String(await admin.send('CLIENT', ['LIST', 'TYPE', 'pubsub'])).matchAll(/id=(\d+)/g)].map(found => found[1]!)
      const before = await pubsubIds()
      cluster.subscribe(channel, message => void heard.push(message), () => void missed.push('told'))
      const quiet = cluster.subscribe(channel, () => {})
      const gone = cluster.subscribe(channel, () => {}, () => void missed.push('gone'))
      await cluster.publish(channel, 'first')
      await Bun.sleep(50)
      gone()
      expect(missed).toEqual([])

      for (const id of (await pubsubIds()).filter(id => !before.includes(id))) {
        await admin.send('CLIENT', ['KILL', 'ID', id])
      }
      const since = Date.now()
      while (missed.length === 0 && Date.now() - since < 3000) {
        await Bun.sleep(20)
      }
      await cluster.publish(channel, 'after')
      await Bun.sleep(50)
      quiet()
      admin.close()

      expect(missed).toEqual(['told'])
      expect(heard).toEqual(['first', 'after'])
    })

    test('counts and hears again after its connections give up reconnecting', async () => {
      const alone = new URL(url)
      alone.pathname = '/13'
      const admin = new RedisClient(url)
      const clientIds = async () => [...String(await admin.send('CLIENT', ['LIST'])).matchAll(/id=(\d+) .* db=13 /g)].map(found => found[1]!)
      const before = await clientIds()
      const cluster = new ValkeyCluster(alone.href, { maxRetries: 0 })
      opened.push(cluster)
      const channel = `test:${crypto.randomUUID()}`
      const heard: string[] = []
      cluster.subscribe(channel, () => void heard.push('heard'))
      await cluster.increment(channel, 1, 60_000)
      await cluster.publish(channel)
      await Bun.sleep(50)

      for (const id of (await clientIds()).filter(id => !before.includes(id))) {
        await admin.send('CLIENT', ['KILL', 'ID', id])
      }
      heard.length = 0
      let counted: number | null = null
      const since = Date.now()
      while ((counted === null || heard.length === 0) && Date.now() - since < 3000) {
        counted ??= await cluster.increment(channel, 1, 60_000).catch(() => null)
        await admin.publish(`13:${channel}`, '')
        await Bun.sleep(50)
      }
      admin.close()

      expect(counted).toBe(2)
      expect(heard.length).toBeGreaterThan(0)
    })
  })
}
