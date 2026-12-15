// A test's cases and hooks, run in zone.js's proxy zone, where fakeAsync works: what zone.js does for jest's globals.
import { afterEach as bunAfterEach }   from 'bun:test'
import { beforeEach as bunBeforeEach } from 'bun:test'
import { it as bunIt }                 from 'bun:test'

type Body = NonNullable<Parameters<typeof bunIt>[1]>
type Case = Parameters<ReturnType<typeof bunIt.each>>[1]

const { withProxyZone } = (Zone as unknown as Record<string, { withProxyZone: <F extends Function>(body: F) => F }>)[Zone.__symbol__('fakeAsyncTest')]!

/** `body` in the proxy zone, taking as many arguments: bun gives `done` to a body that takes one. */
function zoned<F extends Function>(body: F): F {
  return Object.defineProperty(withProxyZone(body), 'length', { value: body.length })
}

/** `test`, its body in the proxy zone. */
function inZone(test: typeof bunIt) {
  return (name: string, body: Body, timeout?: number) => test(name, zoned(body), timeout)
}

// A skipped test or a todo does not run: no zone.
export const it = Object.assign(inZone(bunIt), {
  only: inZone(bunIt.only),
  skip: bunIt.skip,
  todo: bunIt.todo,
  if: (condition: boolean) => inZone(bunIt.if(condition)),
  each: (table: readonly unknown[]) => (name: string, body: Case, timeout?: number) => bunIt.each(table)(name, zoned(body), timeout),
})
export const test = it
export const beforeEach = (body: Body) => bunBeforeEach(zoned(body))
export const afterEach = (body: Body) => bunAfterEach(zoned(body))
