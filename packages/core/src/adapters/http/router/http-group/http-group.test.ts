import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
// --------------------------------------------------------
import { MemoryCluster } from '../../../../application/cluster/memory-cluster/memory-cluster'
import { RateLimits }    from '../../../../application/runtime/rate-limits/rate-limits/rate-limits'
import { currentActor }  from '../../../../domain/actor/current-actor/current-actor'
import { systemClock }   from '../../../../domain/clock/system-clock/system-clock'
import { HttpRouter }    from '../http-router/http-router'

const call = (router: HttpRouter, path: string, init: RequestInit = {}) => router.answer(new Request(`http://shop.test${path}`, init))!

const byHeader = async (request: Request) => (request.headers.get('x-user') ? { userId: request.headers.get('x-user')! } : null)

describe('HttpGroup', () => {
  test('runs its middleware around each route, after the session, with both params', async () => {
    const router = new HttpRouter()
    router.authenticateWith(byHeader)
    const workspaces = router.group('/workspaces/:workspaceId', {
      middleware: async (request, next) => {
        if (request.params.workspaceId !== 'mine') {
          return Response.json({ error: 'not yours' }, { status: 404 })
        }
        const response = await next()
        response.headers.set('x-workspace', request.params.workspaceId)
        return response
      },
    })
    workspaces.get('/things/:id', request => Response.json({ workspace: request.params.workspaceId, id: request.params.id, user: currentActor().userId }))
    const ana = { headers: { 'x-user': 'ana' } }

    const ok = await call(router, '/api/workspaces/mine/things/7', ana)
    expect(await ok.json()).toEqual({ workspace: 'mine', id: '7', user: 'ana' })
    expect(ok.headers.get('x-workspace')).toBe('mine')
    expect((await call(router, '/api/workspaces/other/things/7', ana)).status).toBe(404)
    expect((await call(router, '/api/workspaces/mine/things/7')).status).toBe(401)
  })

  test('without a middleware, it only puts its prefix before its routes, whose params it types', async () => {
    const router = new HttpRouter({ public: true })
    const folder = router.group('/folders/:folderId')
    folder.get('/notes', request => Response.json({ folder: request.params.folderId }))

    expect(await (await call(router, '/api/folders/7/notes')).json()).toEqual({ folder: '7' })
  })

  test('a public route of it runs its middleware all the same; one that needs a session, never without it', async () => {
    const ran: string[] = []
    const router = new HttpRouter()
    const shops = router.group('/shops/:shopId', {
      middleware: (request, next) => {
        ran.push(request.params.shopId)
        return next()
      },
    })
    shops.get('/menu', () => Response.json({ ok: true }), { public: true })
    shops.get('/orders', () => Response.json([]))

    expect((await call(router, '/api/shops/s1/menu')).status).toBe(200)
    expect((await call(router, '/api/shops/s2/orders')).status).toBe(401)
    expect(ran).toEqual(['s1'])
  })

  test('routes each method to its own route', async () => {
    const router = new HttpRouter()
    const group = router.group('/shops/:shopId', { public: true })
    group.get('/things', () => Response.json('GET'))
    group.post('/things', () => Response.json('POST'))
    group.put('/things', () => Response.json('PUT'))
    group.patch('/things', () => Response.json('PATCH'))
    group.delete('/things', () => Response.json('DELETE'))

    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(await (await call(router, '/api/shops/s1/things', { method })).json()).toBe(method)
    }
  })

  test('a group of a group is under both paths, behind both middlewares, the outer one first', async () => {
    const ran: string[] = []
    const router = new HttpRouter({ public: true })
    const workspaces = router.group('/workspaces/:workspaceId', {
      middleware: (request, next) => {
        ran.push(`workspace ${request.params.workspaceId}`)
        return request.params.workspaceId === 'mine' ? next() : Response.json({ error: 'not yours' }, { status: 404 })
      },
    })
    const folders = workspaces.group('/folders/:folderId', {
      middleware: (request, next) => {
        ran.push(`folder ${request.params.folderId} of ${request.params.workspaceId}`)
        return next()
      },
    })
    folders.get('/notes/:id', request => Response.json(request.params))
    folders.group('/labels').get('/all', request => Response.json(request.params))

    expect(await (await call(router, '/api/workspaces/mine/folders/7/notes/1')).json()).toEqual({ workspaceId: 'mine', folderId: '7', id: '1' })
    expect(await (await call(router, '/api/workspaces/mine/folders/8/labels/all')).json()).toEqual({ workspaceId: 'mine', folderId: '8' })
    expect((await call(router, '/api/workspaces/other/folders/7/notes/1')).status).toBe(404)
    expect(ran).toEqual(['workspace mine', 'folder 7 of mine', 'workspace mine', 'folder 8 of mine', 'workspace other'])
  })

  test('a group of a group takes its options, unless it says otherwise', async () => {
    const limits = new RateLimits(new MemoryCluster(), 'shop', systemClock)
    const router = new HttpRouter()
    const shops = router.group('/shops', { public: true, rateLimit: { limit: limits.define('shops.calls', { limit: 1, windowMs: 60_000 }), by: 'ip' } })
    shops.group('/menus').get('/today', () => Response.json('menu'))
    shops.group('/orders', { public: false }).get('/mine', () => Response.json('order'))
    shops.group('/free', { rateLimit: false }).get('/taste', () => Response.json('taste'))

    expect([(await call(router, '/api/shops/menus/today')).status, (await call(router, '/api/shops/menus/today')).status]).toEqual([200, 429])
    expect((await call(router, '/api/shops/orders/mine')).status).toBe(401)
    expect([(await call(router, '/api/shops/free/taste')).status, (await call(router, '/api/shops/free/taste')).status]).toEqual([200, 200])
  })

  test('rateLimit: false leaves out its router\'s limits, for its routes and the limits they add', async () => {
    const limits = new RateLimits(new MemoryCluster(), 'shop', systemClock)
    const router = new HttpRouter({ public: true, rateLimit: { limit: limits.define('api.calls', { limit: 1, windowMs: 60_000 }), by: 'ip' } })
    const open = router.group('/open', { rateLimit: false })
    open.get('/free', () => Response.json('free'))
    open.get('/own', () => Response.json('own'), { rateLimit: { limit: limits.define('own.calls', { limit: 2, windowMs: 60_000 }), by: 'ip' } })

    expect([(await call(router, '/api/open/free')).status, (await call(router, '/api/open/free')).status]).toEqual([200, 200])
    expect([(await call(router, '/api/open/own')).status, (await call(router, '/api/open/own')).status, (await call(router, '/api/open/own')).status]).toEqual([200, 200, 429])
  })

  test('without rateLimit, its routes take its router\'s limits', async () => {
    const limits = new RateLimits(new MemoryCluster(), 'shop', systemClock)
    const router = new HttpRouter({ public: true, rateLimit: { limit: limits.define('api.calls', { limit: 1, windowMs: 60_000 }), by: 'ip' } })
    router.group('/shops').get('/menu', () => Response.json('menu'))

    expect([(await call(router, '/api/shops/menu')).status, (await call(router, '/api/shops/menu')).status]).toEqual([200, 429])
  })
})
