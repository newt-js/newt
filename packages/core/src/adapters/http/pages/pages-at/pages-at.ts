import type { BoundedContext } from '../../../../application/context/bounded-context/bounded-context'
import { modulesOf }           from '../../../../application/context/modules-of/modules-of'
import type { HttpRequest }    from '../../../../application/http/request'
import { HttpRouter }          from '../../../../application/http/router/http-router'
import type { HttpRoute }      from '../../../../application/http/router/route-options'
import type { Authenticator }  from '../../../../application/http/session'
import { runAsActor }          from '../../../../domain/actor/actor'
import { takesGzip }           from '../../frontend'
import { eventStream }         from '../datastar-events/datastar-events'
import { reloadPage }          from '../datastar-events/datastar-events'
import { LivePages }           from '../live/live'
import { inPage }              from '../page-scope/page-scope'
import type { PageModules }    from '../page/page'
import type { PageProps }      from '../page/page'
import { setUpPages }          from '../pages-setup/pages-setup'
import { stylesheetOf }        from '../stylesheet/stylesheet'

/**
 * A kit of components, as `@newt-js/ui-basecoat` gives one: what its pages compose. Only the kit knows how it looks:
 * its stylesheet comes first, before the CSS of the context's own components.
 */
export type UiKit = {
  name: string
  /** Its CSS files, in order. */
  styles: string[]
}

export type PagesOptions = {
  /** The kit its pages compose: its stylesheet first, then that of each component of `components/ui/`. */
  ui?: UiKit
  /** How to know who asks, as the context's API knows it: each page runs as them, and its guards see them. */
  authenticate?: Authenticator
  /**
   * More CSS files, after the kit's and its own components': nothing compiles them. All of them are served as one, at a
   * path that changes with what they say, so a browser keeps it until it does.
   */
  styles?: string[]
  /** The context whose pages they are: every page, region, action and guard is given its modules, published or not. */
  context?: BoundedContext
}

/** Where a stylesheet is served, under the pages' prefix. */
const STYLESHEET = '/_newt/styles'

/** What never changes at its path: a browser keeps it a year without asking again. */
const IMMUTABLE = 'public, max-age=31536000, immutable'

/**
 * The router of a context's pages, at `prefix`, its site's app path: its pages, regions and actions are registered on
 * it as any route is, `router.get('/contacts', ContactsPage)`, in groups and behind middleware, a guard among them. Each
 * of them runs as who asks, and is given what a page is: its modules, its actor, its params, its stylesheet and
 * Datastar, which it serves under `/_newt/`. `folder`, the pages' own: the CSS of each of its components/ui/ comes
 * after the kit's.
 */
export async function pagesAt(folder: string, prefix: string, { authenticate, ui, styles = [], context }: PagesOptions = {}): Promise<HttpRouter> {
  const modules: PageModules = context ? modulesOf(context) : {}
  // The kit's, then each of its own components', each in its folder of components/ui/, then the rest.
  const own = [...new Bun.Glob('components/ui/*/*.css').scanSync({ cwd: folder })].sort().map(file => `${folder}/${file}`)
  const css = [...ui?.styles ?? [], ...own, ...styles]
  const stylesheet = css.length > 0 ? stylesheetOf(css) : null
  if (stylesheet) {
    await stylesheet.now()
  }
  // Datastar, from newt and not a CDN: it works offline, and always at the version newt was tested with. Imported here,
  // not at the top: @newt-js/html is a dependency, loaded only as a backend with pages runs.
  const { DATASTAR_FILE, DATASTAR_VERSION } = await import('@newt-js/html')
  // Its version in the path, so a browser keeps it until it changes.
  const datastar = `/_newt/datastar@${DATASTAR_VERSION}.js`
  // Each of its routes runs as who asks, given what a page is; a redirect to what Datastar asks for, as a guard sends
  // one, has its page loaded again instead, whose own guards send it on, back to that page and not to a region.
  // Its own files, its stylesheet and Datastar, answered as they are: no one to know, no page to give them.
  const assets = new Set<HttpRoute>()
  const around = (route: HttpRoute): HttpRoute => assets.has(route) ? route : async (request: HttpRequest) => {
    const actor = authenticate ? await authenticate(request) : null
    const href = stylesheet ? `${prefix}${STYLESHEET}/${(await stylesheet.now()).hash}.css` : null
    const props: PageProps = { request, params: request.params as Record<string, string>, actor, stylesheet: href, datastar: `${prefix}${datastar}`, live: null, modules }
    const run = () => inPage(props, async () => {
      const answered = await route(request)
      const away = answered.status >= 300 && answered.status < 400
      return away && request.headers.get('datastar-request') === 'true' ? eventStream(reloadPage()) : answered
    })
    return actor ? runAsActor(actor, run) : run()
  }
  // Who may see a page is its guards' to say, not the router's.
  const router = new HttpRouter({ prefix, public: true, around })
  setUpPages(router, { prefix, live: new LivePages(), context, names: new Map() })
  const asset = (path: string, route: HttpRoute) => {
    assets.add(route)
    router.get(path, route)
  }
  if (stylesheet) {
    asset(`${STYLESHEET}/:hash`, async request => {
      // Kept for good at the path of what it says now; at another, a page painted before it changed, not kept.
      const current = new URL(request.url).pathname.endsWith(`/${(await stylesheet.now()).hash}.css`)
      const headers = { 'content-type': 'text/css; charset=utf-8', 'cache-control': current ? IMMUTABLE : 'no-cache', 'vary': 'accept-encoding' }
      // Gzipped to whoever takes it so, as every browser does: a tenth of what it weighs.
      if (takesGzip(request.headers.get('accept-encoding'))) {
        return new Response(await stylesheet.gzipped(), { headers: { ...headers, 'content-encoding': 'gzip' } })
      }
      const { css } = await stylesheet.now()
      return new Response(css, { headers })
    })
  }
  asset(datastar, () => new Response(Bun.file(DATASTAR_FILE), {
    headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': IMMUTABLE },
  }))
  return router
}
