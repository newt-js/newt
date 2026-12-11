import type { Html }           from '@newt-js/html'
// --------------------------------------------------------
import type { BoundedContext } from '../../../../application/context/bounded-context/bounded-context'
import { modulesOf }           from '../../../../application/context/modules-of/modules-of'
import { runAsActor }          from '../../../../domain/actor/run-as-actor/run-as-actor'
import type { HttpRequest }    from '../../request/http-request'
import { HttpRouter }          from '../../router/http-router/http-router'
import type { Authenticator }  from '../../session/authenticator'
import type { Guard }          from '../guard/guard'
import { htmlAnswer }          from '../html-answer/html-answer'
import type { Layout }         from '../layout/layout'
import type { Page }           from '../page/page'
import type { PageModules }    from '../page/page'
import type { PageProps }      from '../page/page'
import { routeOfPage }         from '../route-of-page/route-of-page'
import { shapeOf }             from '../route-of-page/route-of-page'
import type { Stylesheet }     from '../stylesheet/stylesheet'
import { stylesheetOf }        from '../stylesheet/stylesheet'

export type PagesOptions = {
  /** How to know who asks, as the context's API knows it: each page runs as them, and its guards see them. */
  authenticate?: Authenticator
  /**
   * The CSS files of its stylesheet, in order, as a browser reads them: nothing compiles them. They are served as one,
   * at a path that changes with what they say, so a browser keeps it until it does.
   */
  styles?: string[]
  /** The context whose pages they are: every page, layout and guard is given its modules, published or not. */
  context?: BoundedContext
}

/** Where a stylesheet is served, under the pages' prefix. */
const STYLESHEET = '/_newt/styles'

/** What never changes at its path: a browser keeps it a year without asking again. */
const IMMUTABLE = 'public, max-age=31536000, immutable'

/** A page with what frames and guards it: the layouts and guards of its folder and every folder above, outermost first. */
type FoundPage = { paint: Page, layouts: Layout[], guards: Guard[] }

/**
 * The router of a context's pages, from its folder: each `**\/page.tsx` is a GET at its path under `prefix`, its folders
 * the path and a `[param]` one of its segments. A `guard.ts` guards, and a `layout.tsx` frames, every page in its folder
 * and under it. Two pages at one path stop it, naming both.
 */
export async function pagesAt(folder: string, prefix: string, { authenticate, styles = [], context }: PagesOptions = {}): Promise<HttpRouter> {
  const modules: PageModules = context ? modulesOf(context) : {}
  const files = [...new Bun.Glob('**/{page.tsx,layout.tsx,guard.ts}').scanSync({ cwd: folder })].map(file => file.replaceAll('\\', '/'))
  const exported = async <T>(file: string, what: string): Promise<T> => {
    const { default: found } = await import(`${folder}/${file}`) as { default?: T }
    if (typeof found !== 'function') {
      throw new Error(`${file} gives no ${what}: export default ${what}(…)`)
    }
    return found
  }
  const at = (name: string) => new Map(files.filter(file => file === name || file.endsWith(`/${name}`)).map(file => [folderOf(file), file]))
  const layouts = at('layout.tsx')
  const guards = at('guard.ts')
  const router = new HttpRouter({ prefix })
  const stylesheet = styles.length > 0 ? stylesheetOf(styles) : null
  if (stylesheet) {
    await stylesheet.now()
    router.get(`${STYLESHEET}/:hash`, async () => {
      const { css } = await stylesheet.now()
      return new Response(css, { headers: { 'content-type': 'text/css; charset=utf-8', 'cache-control': IMMUTABLE } })
    }, { public: true })
  }
  // Datastar, from newt and not a CDN: it works offline, and always at the version newt was tested with. Imported here,
  // not at the top: @newt-js/html is optional, and a backend without pages never loads it.
  const { DATASTAR_FILE, DATASTAR_VERSION } = await import('@newt-js/html')
  // Its version in the path, so a browser keeps it until it changes.
  const datastar = `/_newt/datastar@${DATASTAR_VERSION}.js`
  router.get(datastar, () => new Response(Bun.file(DATASTAR_FILE), {
    headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': IMMUTABLE },
  }), { public: true })
  const taken = new Map<string, string>()
  for (const file of [...at('page.tsx').values()].sort()) {
    const path = routeOfPage(file, prefix)
    const other = taken.get(shapeOf(path))
    if (other) {
      throw new Error(`${other} and ${file} are both the page at ${prefix}${path || '/'}`)
    }
    taken.set(shapeOf(path), file)
    const above = foldersAbove(folderOf(file))
    const found: FoundPage = {
      paint: await exported<Page>(file, 'page'),
      layouts: await Promise.all(above.flatMap(each => layouts.has(each) ? [exported<Layout>(layouts.get(each)!, 'layout')] : [])),
      guards: await Promise.all(above.flatMap(each => guards.has(each) ? [exported<Guard>(guards.get(each)!, 'guard')] : [])),
    }
    // Who may see it is its guards' to say, not the router's.
    router.get(path, request => answer(found, request, { authenticate, stylesheet, prefix, modules, datastar: `${prefix}${datastar}` }), { public: true })
  }
  return router
}

type Answering = { authenticate: Authenticator | undefined, stylesheet: Stylesheet | null, prefix: string, modules: PageModules, datastar: string }

async function answer({ paint, layouts, guards }: FoundPage, request: HttpRequest, { authenticate, stylesheet, prefix, modules, datastar }: Answering): Promise<Response> {
  const actor = authenticate ? await authenticate(request) : null
  const href = stylesheet ? `${prefix}${STYLESHEET}/${(await stylesheet.now()).hash}.css` : null
  const props: PageProps = { request, params: request.params as Record<string, string>, actor, stylesheet: href, datastar, modules }
  const run = async () => {
    for (const each of guards) {
      const stopped = await each(props)
      if (stopped) {
        return stopped
      }
    }
    const painted = await paint(props)
    if (painted instanceof Response) {
      return painted
    }
    let framed: Promise<Html> = Promise.resolve(painted)
    for (const each of layouts.toReversed()) {
      framed = Promise.resolve(each({ ...props, children: framed }))
    }
    return htmlAnswer(await framed)
  }
  return actor ? runAsActor(actor, run) : run()
}

/** The folder of a file under the pages' folder: '' for one at its root. */
function folderOf(file: string): string {
  return file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : ''
}

/** A folder and every folder above it, outermost first: '' and then 'contacts' for 'contacts'. */
function foldersAbove(folder: string): string[] {
  const parts = folder === '' ? [] : folder.split('/')
  return ['', ...parts.map((_, index) => parts.slice(0, index + 1).join('/'))]
}
