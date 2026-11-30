import type { HttpRouter }               from '@newt-js/core/http'
import { bodyOf }                        from '@newt-js/core/http'
import { pageRequestFrom }               from '@newt-js/core/http'
import { queryOf }                       from '@newt-js/core/http'
// --------------------------------------------------------
import type { ApplicationClient_Module } from './application-client.module'

export function registerApplicationClientRoutes(router: HttpRouter, applicationClients: ApplicationClient_Module) {
  router.post('/application-clients', async request => {
    const registered = await applicationClients.register(await bodyOf(request))
    return Response.json(registered, { status: 201 })
  })
  router.get('/application-clients', async request => {
    // `?applicationId=` lists one application's clients; the filter checks it.
    const { applicationId } = queryOf(request)
    return Response.json(await applicationClients.paginate({ applicationId }, pageRequestFrom(request)))
  })
  router.get('/application-clients/:id', async request => {
    return Response.json(await applicationClients.get(request.params.id))
  })
  router.patch('/application-clients/:id', async request => {
    return Response.json(await applicationClients.update({ ...await bodyOf(request), id: request.params.id }))
  })
  router.delete('/application-clients/:id', async request => {
    await applicationClients.delete(request.params.id)
    return new Response(null, { status: 204 })
  })
  return { one: router.group('/application-clients/:applicationClientId') }
}
