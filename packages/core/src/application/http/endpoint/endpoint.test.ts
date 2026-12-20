import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { expectTypeOf }  from 'bun:test'
import { test }          from 'bun:test'
import { z }             from 'zod'
// --------------------------------------------------------
import { systemClock }   from '../../../domain/clock/clock'
import { NotFoundError } from '../../../domain/errors/errors'
import { MemoryCluster } from '../../cluster/memory-cluster/memory-cluster'
import { RateLimits }    from '../../runtime/rate-limit/rate-limit'
import { HttpRouter }    from '../router/http-router'
import { endpoint }      from './endpoint'
import { group }         from './endpoint'

class ThingNotFound extends NotFoundError {
  readonly code = 'thing.not_found'
}

type Thing = { id: string, name: string }

const ThingChanges = z.object({ name: z.string().min(1) })

const things = new Map<string, Thing>([['7', { id: '7', name: 'Seven' }]])

const thingsApi = () => [
  endpoint.get('/things', {
    query: z.object({ q: z.string().optional() }),
    handler: ({ query }) => [...things.values()].filter(thing => thing.name.includes(query.q ?? '')),
  }),
  endpoint.get('/things/:id', {
    handler: ({ params }) => {
      const found = things.get(params.id)
      if (!found) {
        throw new ThingNotFound('No such thing')
      }
      return found
    },
  }),
  endpoint.post('/things', {
    body: ThingChanges,
    status: 201,
    handler: ({ body }) => ({ id: 'new', name: body.name }),
  }),
  endpoint.delete('/things/:id', {
    handler: () => undefined,
  }),
  endpoint.get('/things/:id/open', {
    public: true,
    handler: ({ params }) => new Response(null, { status: 302, headers: { location: `/things/${params.id}` } }),
  }),
]

const router = new HttpRouter()
router.authenticateWith(async request => request.headers.has('x-user') ? { userId: request.headers.get('x-user')! } : null)
router.mount(thingsApi())

const ANA = { 'x-user': 'ana' }

const call = (path: string, init: RequestInit = {}) => router.answer(new Request(`http://shop.test/api${path}`, { ...init, headers: { ...ANA, ...init.headers } }))!

describe('endpoint', () => {
  test('answers what its handler gives as JSON, with its query parsed', async () => {
    const answer = await call('/things?q=Sev')
    expect([answer.status, await answer.json()]).toEqual([200, [{ id: '7', name: 'Seven' }]])
  })

  test('answers with its own status, and a body that is not valid with a 400 and its issues', async () => {
    const post = (body: unknown) => call('/things', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const made = await post({ name: 'Eight' })
    const refused = await post({ name: '' })
    expect([made.status, await made.json()]).toEqual([201, { id: 'new', name: 'Eight' }])
    expect(refused.status).toBe(400)
    expect(await refused.json()).toMatchObject({ code: 'validation', issues: [{ path: ['name'] }] })
  })

  test('answers a domain error with its status, as every route', async () => {
    const missing = await call('/things/8')
    expect(missing.status).toBe(404)
    expect(await missing.json()).toMatchObject({ code: 'thing.not_found' })
  })

  test('answers 204 when its handler gives nothing, and a Response of its own as it is', async () => {
    expect((await call('/things/7', { method: 'DELETE' })).status).toBe(204)
    const opened = await router.answer(new Request('http://shop.test/api/things/7/open'))!
    expect([opened.status, opened.headers.get('location')]).toEqual([302, '/things/7'])
  })

  test('takes its route options: private unless it says public', async () => {
    expect((await router.answer(new Request('http://shop.test/api/things'))!).status).toBe(401)
  })

  test('keeps in its type what crosses it', () => {
    type Types<Each> = NonNullable<Each extends { types?: infer Kept } ? Kept : never>
    type Of<Method, Path> = Types<Extract<ReturnType<typeof thingsApi>[number], { method: Method, path: Path }>>
    expectTypeOf<Of<'GET', '/things'>>().toEqualTypeOf<{ params: {}, query: { q?: string | undefined }, body: undefined, output: Thing[] }>()
    expectTypeOf<Of<'GET', '/things/:id'>['params']>().toEqualTypeOf<{ id: string }>()
    expectTypeOf<Of<'POST', '/things'>['body']>().toEqualTypeOf<{ name: string }>()
    expectTypeOf<Of<'DELETE', '/things/:id'>['output']>().toEqualTypeOf<undefined>()
    expectTypeOf<Of<'GET', '/things/:id/open'>['output']>().toEqualTypeOf<Response>()
  })

  // Never run: what it checks is its types.
  test('is written by its method and path, and reads only the params of that path', () => {
    const unwritten = () => [
      // @ts-expect-error: no such method
      endpoint.fetch('/things', { handler: () => null }),
      // @ts-expect-error: a path starts with /
      endpoint.get('things', { handler: () => null }),
      endpoint.get('/things/:id', {
        // @ts-expect-error: /things/:id has no :name
        handler: ({ params }) => params.name,
      }),
    ]
    expect(unwritten).toBeFunction()
  })
})

describe('group', () => {
  // A module's groups, as it offers them to the others, and a module that hangs its endpoints from them.
  const seen: string[] = []
  const limits = new RateLimits(new MemoryCluster(), 'shop', systemClock)
  const shelves = {
    collection: group('/shelves'),
    item: group('/shelves/:shelfId', {
      middleware: (request, next) => {
        seen.push(request.params.shelfId)
        return next()
      },
    }),
  }
  const pages = shelves.item.group('/books/:bookId', { public: true, rateLimit: { limit: limits.define('books.reads', { limit: 1, windowMs: 60_000 }), by: 'ip' } })
  const booksApi = () => [
    shelves.collection.get('/labels', { handler: () => ['new'] }),
    shelves.item.get('/books', { handler: ({ params }) => [{ shelf: params.shelfId }] }),
    shelves.item.get('/books/:bookId', { handler: ({ params }) => ({ shelf: params.shelfId, book: params.bookId }) }),
    pages.get('/pages', { handler: ({ params }) => ({ shelf: params.shelfId, book: params.bookId }) }),
  ]
  const router = new HttpRouter()
  router.authenticateWith(async () => ({ userId: 'ana' }))
  router.mount(booksApi())
  const at = async (path: string) => {
    const answer = await router.answer(new Request(`http://shop.test/api${path}`))!
    return [answer.status, await answer.json()]
  }

  test('puts its prefix before the paths of its endpoints, whose handlers read its params', async () => {
    expect(booksApi().map(each => `${each.method} ${each.path}`)).toEqual([
      'GET /shelves/labels', 'GET /shelves/:shelfId/books', 'GET /shelves/:shelfId/books/:bookId', 'GET /shelves/:shelfId/books/:bookId/pages',
    ])
    expect(await at('/shelves/labels')).toEqual([200, ['new']])
    expect(await at('/shelves/s1/books/b2')).toEqual([200, { shelf: 's1', book: 'b2' }])
  })

  test('runs its middleware and takes its options, a group under it its own too', async () => {
    seen.length = 0
    await at('/shelves/s1/books')
    expect(seen).toEqual(['s1'])
    expect(await at('/shelves/s2/books/b3/pages')).toEqual([200, { shelf: 's2', book: 'b3' }])
    expect((await at('/shelves/s2/books/b3/pages'))[0]).toBe(429)
    // A request its rate limit refuses never reaches the middleware, as on any group of a router.
    expect(seen).toEqual(['s1', 's2'])
  })

  test("drops its router's rate limits when it says rateLimit: false, as a router's group", async () => {
    const tries = new RateLimits(new MemoryCluster(), 'shop', systemClock).define('shop.tries', { limit: 1, windowMs: 60_000 })
    const free = group('/free', { rateLimit: false })
    const limited = new HttpRouter({ public: true, rateLimit: { limit: tries, by: 'ip' } })
    limited.mount([free.get('/x', { handler: () => 'ok' }), free.group('/deeper').get('/y', { handler: () => 'ok' }), endpoint.get('/kept', { handler: () => 'ok' })])
    const status = async (path: string) => (await limited.answer(new Request(`http://shop.test/api${path}`))!).status
    expect([await status('/free/x'), await status('/free/x'), await status('/free/deeper/y'), await status('/free/deeper/y')]).toEqual([200, 200, 200, 200])
    expect([await status('/kept'), await status('/kept')]).toEqual([200, 429])
  })

  test('answers its status, also when it gives nothing', async () => {
    const router = new HttpRouter({ public: true })
    router.mount([endpoint.post('/accepted', { status: 202, handler: () => undefined })])
    const answer = await router.answer(new Request('http://shop.test/api/accepted', { method: 'POST' }))!
    expect([answer.status, await answer.text()]).toEqual([202, ''])
  })

  test('keeps in its type the whole path, and its params', () => {
    type Paths = ReturnType<typeof booksApi>[number]['path']
    expectTypeOf<Paths>().toEqualTypeOf<'/shelves/labels' | '/shelves/:shelfId/books' | '/shelves/:shelfId/books/:bookId' | '/shelves/:shelfId/books/:bookId/pages'>()
    type Pages = NonNullable<Extract<ReturnType<typeof booksApi>[number], { path: '/shelves/:shelfId/books/:bookId/pages' }>['types']>
    expectTypeOf<Pages['params']>().toEqualTypeOf<{ shelfId: string, bookId: string }>()
    shelves.item.get('/books', {
      // @ts-expect-error: /shelves/:shelfId/books has no :bookId
      handler: ({ params }) => params.bookId,
    })
    // @ts-expect-error: a group's prefix starts with /
    group('shelves')
    // @ts-expect-error: a group's prefix starts with /
    shelves.item.group('books')
  })
})
