import type { Html }        from '@newt-js/html'
// --------------------------------------------------------
import type { HttpRequest } from '../../../../application/http/request'
import type { HttpRoute }   from '../../../../application/http/router/route-options'
import type { RouteAt }     from '../../../../application/http/router/route-options'
import { TO_ROUTE }         from '../../../../application/http/router/route-options'
import type { Actor }       from '../../../../domain/actor/actor'
import { htmlAnswer }       from '../html-answer/html-answer'
import { currentPage }      from '../page-scope/page-scope'
import { inPage }           from '../page-scope/page-scope'
import { filled }           from '../pages-setup/pages-setup'
import { setupAt }          from '../pages-setup/pages-setup'
import { urlSignalsOf }     from '../region/region'
import { withUrlSignals }   from '../region/region'

/**
 * What a page, its guards and what it paints are given: the request, the values of its path's `:params`, who asks, and
 * the modules of their context.
 */
export type PageProps<Modules = PageModules> = {
  request: HttpRequest
  params: Record<string, string>
  /** Who is signed in, if the pages were given how to know it; null for nobody. */
  actor: Actor | null
  /** Where the pages' stylesheet is, for its <Document>: null without styles. */
  stylesheet: string | null
  /** Where newt serves Datastar, pinned, for its <Document>: under the pages' prefix, at a path with its version. */
  datastar: string
  /**
   * Where the page's live stream is, for its <Document>, which opens it as the page loads: newt sends what changes by
   * it. Null in what is not a page, as a region or an action.
   */
  live: string | null
  /** Every module of the context `pagesAt` is given, by name: its use cases run as who asks. None without a context. */
  modules: Modules
}

/** The modules of a page's context, untyped: a page names the ones it reads, as `page<{ contact: Contact_Module }>`. */
export type PageModules = Readonly<Record<string, unknown>>

/** What a page paints: HTML, the JSX of `@newt-js/html`, or a Response of its own, such as a redirect. */
export type Painted = Html | Response | Promise<Html | Response>

/** A page: what it paints, and the GET it is once registered on the pages' router, `page.get('', ContactsPage)`. */
export type Page<Modules = PageModules> = ((props: PageProps<Modules>) => Painted) & { readonly [TO_ROUTE]: (at: RouteAt) => HttpRoute }

/** The query of a page's own path that asks for its live stream: what its <Document> opens. */
export const LIVE = 'newt-live'

/**
 * A page: `export const ContactsPage = page<{ contact: Contact_Module }>(…)`, registered as a GET on the pages' router.
 * It paints its whole document, its layout too. At its path with `?newt-live`, it is its live stream, behind the same
 * middleware: an SSE its <Document> opens, which stays open while the page does, by which its regions are painted again.
 */
export function page<Modules = PageModules>(paint: (props: PageProps<Modules>) => Painted): Page<Modules> {
  const toRoute = (at: RouteAt): HttpRoute => {
    if (at.method !== 'GET') {
      throw new Error(`A page is a GET, but one is registered at ${at.method} ${at.path || '/'}: register it with get`)
    }
    const setup = setupAt(at, 'A page')
    return async request => {
      const url = new URL(request.url)
      // Its own path, from its route's, its params escaped: never the path as it was asked for, which goes into its
      // <Document>'s expression as it is.
      const props: PageProps = { ...currentPage()!, live: `${filled(at.path, request.params as Record<string, string>, 'A page')}?${LIVE}` }
      if (url.searchParams.has(LIVE)) {
        return setup.live.stream(url.pathname.slice(setup.prefix.length) || '/', props)
      }
      // Its regions read the page they are painted in: its modules, its actor and its request.
      const painted = await inPage(props, () => paint(props as PageProps<Modules>))
      return painted instanceof Response ? painted : htmlAnswer(withUrlSignals(painted.toString(), urlSignalsOf(props)))
    }
  }
  return Object.assign((props: PageProps<Modules>) => paint(props), { [TO_ROUTE]: toRoute })
}
