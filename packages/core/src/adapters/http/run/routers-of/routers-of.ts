import { HttpRouter }        from '../../router/http-router/http-router'
import type { ContextToRun } from '../run-contexts-options'
import { siteOfRun }         from '../site-of-run/site-of-run'

/** Each context's router, which must answer where its site has its API: the app and the health count on it. */
export function routersOf(contexts: ContextToRun[]): HttpRouter[] {
  const routers: HttpRouter[] = []
  for (const each of contexts) {
    const { context, router } = each
    if (!router) continue
    const { api } = siteOfRun(each)
    if (router.prefix !== api) {
      throw new Error(`${context.name}'s router is at ${router.prefix || '/'}: its site has its API at ${api || '/'}`)
    }
    routers.push(router)
  }
  return routers
}
