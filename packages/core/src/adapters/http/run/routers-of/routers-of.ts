import { HttpRouter }        from '../../router/http-router/http-router'
import type { ContextToRun } from '../run-contexts-options'
import { siteOfRun }         from '../site-of-run/site-of-run'

/**
 * Each context's routers: its API's, which must answer where its site has its API (the app and the health count on
 * it), and its pages', which must answer where its site has its app.
 */
export function routersOf(contexts: ContextToRun[]): HttpRouter[] {
  const routers: HttpRouter[] = []
  for (const each of contexts) {
    const { context, router, pages } = each
    const { api, app } = siteOfRun(each)
    if (router) {
      if (router.prefix !== api) {
        throw new Error(`${context.name}'s router is at ${router.prefix || '/'}: its site has its API at ${api || '/'}`)
      }
      routers.push(router)
    }
    if (pages) {
      if (pages.prefix !== app) {
        throw new Error(`${context.name}'s pages are at ${pages.prefix || '/'}: its site has its app at ${app || '/'}`)
      }
      routers.push(pages)
    }
  }
  return routers
}
