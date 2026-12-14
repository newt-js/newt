import { afterEach }    from 'bun:test'
import { beforeEach }   from 'bun:test'
import { describe }     from 'bun:test'
import { expect }       from 'bun:test'
import { test }         from 'bun:test'
// --------------------------------------------------------
import { captureLines } from '../../../platform/log/log'
import type { Cluster } from '../../cluster'

export type ClusterFixture = {
  open(): Promise<Cluster>
  close?(cluster: Cluster): Promise<void>
}

export function describeClusterContract(name: string, fixture: ClusterFixture): void {
  describe(`${name} keeps the Cluster contract`, () => {
    let cluster: Cluster
    const key = (name: string) => `test:${crypto.randomUUID()}:${name}`

    beforeEach(async () => {
      cluster = await fixture.open()
    })

    afterEach(() => fixture.close?.(cluster))

    test('counts nothing for a key it does not have', async () => {
      expect(await cluster.count(key('none'))).toBe(0)
    })

    test('increments a key, by what it is told, and says what it holds now', async () => {
      const k = key('a')

      expect(await cluster.increment(k, 1, 60_000)).toBe(1)
      expect(await cluster.increment(k, 2, 60_000)).toBe(3)
      expect(await cluster.increment(k, -1, 60_000)).toBe(2)
      expect(await cluster.count(k)).toBe(2)
    })

    test('increments at once: many side by side never lose one', async () => {
      const k = key('many')

      await Promise.all(Array.from({ length: 50 }, () => cluster.increment(k, 1, 60_000)))

      expect(await cluster.count(k)).toBe(50)
    })

    test('forgets a key once its time to live runs out, or when told', async () => {
      const short = key('short')
      const told = key('told')
      await cluster.increment(short, 1, 30)
      await cluster.increment(told, 1, 60_000)

      await cluster.forget(told)
      await Bun.sleep(80)

      expect(await cluster.count(short)).toBe(0)
      expect(await cluster.count(told)).toBe(0)
    })

    test('tells every listener of a channel, and no other, until it unsubscribes', async () => {
      const channel = key('channel')
      const heard: string[] = []
      const stop = cluster.subscribe(channel, () => void heard.push('one'))
      cluster.subscribe(channel, () => void heard.push('two'))
      cluster.subscribe(key('other'), () => void heard.push('other'))

      await cluster.publish(channel)
      await Bun.sleep(30)
      stop()
      await cluster.publish(channel)
      await Bun.sleep(30)

      expect(heard.sort()).toEqual(['one', 'two', 'two'])
    })

    test('every listener hears the message as it was published, whatever it holds', async () => {
      const channel = key('message')
      const messages = [
        JSON.stringify({ name: 'Ñandú 🐦 ünïcödé', lines: 'one\ntwo\r\nthree' }),
        'a\nb\n\n',
        'x'.repeat(100_000),
      ]
      const one: string[] = []
      const two: string[] = []
      cluster.subscribe(channel, message => void one.push(message))
      cluster.subscribe(channel, message => void two.push(message))

      for (const message of messages) {
        await cluster.publish(channel, message)
      }
      const since = Date.now()
      while ((one.length < messages.length || two.length < messages.length) && Date.now() - since < 3000) {
        await Bun.sleep(10)
      }

      expect(one).toEqual(messages)
      expect(two).toEqual(messages)
    })

    test('a message published with none, or empty, is heard as an empty string', async () => {
      const channel = key('empty')
      const heard: string[] = []
      cluster.subscribe(channel, message => void heard.push(message))

      await cluster.publish(channel)
      await cluster.publish(channel, '')
      await Bun.sleep(30)

      expect(heard).toEqual(['', ''])
    })

    test('never says a listener may have missed messages while its connection holds', async () => {
      const channel = key('missed')
      const heard: string[] = []
      const missed: string[] = []
      cluster.subscribe(channel, message => void heard.push(message), () => void missed.push(channel))

      await cluster.publish(channel, 'one')
      await cluster.publish(channel, 'two')
      await Bun.sleep(50)

      expect(heard).toEqual(['one', 'two'])
      expect(missed).toEqual([])
    })

    test('a listener that throws is logged, and the others still hear', async () => {
      const channel = key('throws')
      const heard: string[] = []
      const log = captureLines()
      cluster.subscribe(channel, () => {
        throw new Error('boom')
      })
      cluster.subscribe(channel, () => void heard.push('two'))

      try {
        await cluster.publish(channel)
        await Bun.sleep(50)
      } finally {
        log.restore()
      }

      expect(heard).toEqual(['two'])
      expect(log.said('error')).toEqual([`[${name}] a listener of ${channel} failed`])
    })
  })
}
