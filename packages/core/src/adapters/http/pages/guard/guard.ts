import type { Middleware }  from '../../../../application/http/router/route-options'
import { currentPage }      from '../page-scope/page-scope'
import type { PageModules } from '../page/page'
import type { PageProps }   from '../page/page'

/** What a guard checks: nothing lets the request go on; a Response, such as a redirect to sign in, is the answer in its place. */
export type Guard<Modules = PageModules> = (props: PageProps<Modules>) => Response | undefined | Promise<Response | undefined>

/**
 * A guard of pages, as a group's middleware: `router.group('', { middleware: signedIn })`. It is given what a page is,
 * who asks among it, and guards every page, region and action of the group. A redirect it answers to what Datastar asks
 * for, a region or an action, has the page loaded again instead, whose own guards send it on.
 */
export function guard<Modules = PageModules>(check: Guard<Modules>): Middleware<any> {
  return async (_request, next) => {
    const props = currentPage()
    if (!props) {
      throw new Error('A guard of pages runs on the pages\' router, the one pagesAt gives: on another, use a middleware of its own')
    }
    return await check(props as PageProps<Modules>) ?? next()
  }
}
