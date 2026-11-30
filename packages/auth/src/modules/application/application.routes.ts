import type { HttpRouter }         from '@newt-js/core/http'
import { bodyOf }                  from '@newt-js/core/http'
import { pageRequestFrom }         from '@newt-js/core/http'
import { requestHost }             from '@newt-js/core/http'
// --------------------------------------------------------
import type { Application_Module } from './application.module'

export function registerApplicationRoutes(
  router: HttpRouter,
  applications: Application_Module,
) {
  router.post('/applications', async request => {
    const created = await applications.create(await bodyOf(request))
    return Response.json(created, { status: 201 })
  })
  router.get('/applications', async request => {
    const page = pageRequestFrom(request)
    return Response.json(await applications.paginate({}, page))
  })
  // Public: the application whose subdomain the request came to, so that its login page can show it.
  router.get('/applications/current', async request => {
    const host = requestHost(request) ?? new URL(request.url).host
    return Response.json(await applications.fromHost(host))
  }, { public: true })
  router.get('/applications/:id', async request => {
    return Response.json(await applications.get(request.params.id))
  })
  // Its name, its registration and its home: the body's other fields, and a slug among them, are not taken.
  router.patch('/applications/:id', async request => {
    const { name, registration, homeUrl } = await bodyOf(request)
    return Response.json(await applications.update({ id: request.params.id, name, registration, homeUrl }))
  })
  return { one: router.group('/applications/:applicationId') }
}
