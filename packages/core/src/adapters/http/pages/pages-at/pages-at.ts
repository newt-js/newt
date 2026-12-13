import type { Html }           from '@newt-js/html'
// --------------------------------------------------------
import type { BoundedContext } from '../../../../application/context/bounded-context/bounded-context'
import { modulesOf }           from '../../../../application/context/modules-of/modules-of'
import { MalformedBody }       from '../../../../application/http/errors'
import type { HttpRequest }    from '../../../../application/http/request'
import { HttpRouter }          from '../../../../application/http/router/http-router'
import type { Authenticator }  from '../../../../application/http/session'
import { runAsActor }          from '../../../../domain/actor/actor'
import { DONE }                from '../action/action'
import { FORM }                from '../action/action'
import { INPUT }               from '../action/action'
import { actionServedAt }      from '../action/action'
import { definitionOfAction }  from '../action/action'
import { formIdAt }            from '../action/action'
import { isAction }            from '../action/action'
import { signalsNameAt }       from '../action/action'
import { eventStream }         from '../datastar-events/datastar-events'
import { patchElements }       from '../datastar-events/datastar-events'
import { patchSignals }        from '../datastar-events/datastar-events'
import { reloadPage }          from '../datastar-events/datastar-events'
import { errorEvents }         from '../form/form'
import { errorsOf }            from '../form/form'
import { fieldsOf }            from '../form/form'
import type { Guard }          from '../guard/guard'
import { writePagesGen }       from '../href/href'
import { htmlAnswer }          from '../html-answer/html-answer'
import type { Layout }         from '../layout/layout'
import { ITEM_KEY }            from '../live/live'
import { LivePages }           from '../live/live'
import { inPage }              from '../page-scope/page-scope'
import type { Page }           from '../page/page'
import type { PageModules }    from '../page/page'
import type { PageProps }      from '../page/page'
import { APPEND }              from '../region/region'
import { KEY }                 from '../region/region'
import { MORE }                from '../region/region'
import { PIN }                 from '../region/region'
import { PRESENT }             from '../region/region'
import { definitionOf }        from '../region/region'
import { insideOf }            from '../region/region'
import { isRegion }            from '../region/region'
import { itemEvents }          from '../region/region'
import { paintRegion }         from '../region/region'
import { servedAt }            from '../region/region'
import { urlSignalsOf }        from '../region/region'
import { withUrlSignals }      from '../region/region'
import { routeOfPage }         from '../route-of-page/route-of-page'
import { shapeOf }             from '../route-of-page/route-of-page'
import type { Stylesheet }     from '../stylesheet/stylesheet'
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
  /** The context whose pages they are: every page, layout and guard is given its modules, published or not. */
  context?: BoundedContext
}

/** Where a stylesheet is served, under the pages' prefix. */
const STYLESHEET = '/_newt/styles'

/** What never changes at its path: a browser keeps it a year without asking again. */
const IMMUTABLE = 'public, max-age=31536000, immutable'

/** Where a region is painted again, under the pages' prefix: at its name. */
const REGIONS = '/_newt/regions'

/** Where an action is answered, under the pages' prefix: at the path of its file, and its name in it. */
const ACTIONS = '/_newt/actions'

/** Where a page's live stream is, under the pages' prefix: at the page's own path. */
const LIVE = '/_newt/live'

/** A page with what frames and guards it: the layouts and guards of its folder and every folder above, outermost first. */
/**
 * `region`, its name when it is a region's endpoint and not a page. `fromDatastar`, when Datastar asks for it from its
 * page, as it asks for a region or an action: a guard that sends it elsewhere has the page loaded again instead.
 */
type FoundPage = { paint: Page, layouts: Layout[], guards: Guard[], region?: string, fromDatastar?: true, isPage?: true }

/**
 * The router of a context's pages, from its folder: each `**\/page.tsx` is a GET at its path under `prefix`, its folders
 * the path and a `[param]` one of its segments. A `guard.ts` guards, and a `layout.tsx` frames, every page in its folder
 * and under it. Two pages at one path stop it, naming both.
 *
 * Each region a `*.region.tsx` exports is painted again, on its own, at `/_newt/regions/<its name>`: guarded as a page
 * of its folder, and given its signals as Datastar sends them. Each action a `*.action.ts` exports is a POST at
 * `/_newt/actions/<its file>/<its name>`, guarded the same way.
 *
 * Each page has its live stream at `/_newt/live/<its path>`, guarded as the page: an SSE its <Head /> opens, which stays
 * open while the page does. A region that names events is painted again by it, in every page open that shows it, once
 * its context publishes one.
 */
export async function pagesAt(folder: string, prefix: string, { authenticate, ui, styles = [], context }: PagesOptions = {}): Promise<HttpRouter> {
  const modules: PageModules = context ? modulesOf(context) : {}
  const files = [...new Bun.Glob('**/{page.tsx,layout.tsx,guard.ts,*.region.ts,*.region.tsx,*.action.ts}').scanSync({ cwd: folder })].map(file => file.replaceAll('\\', '/'))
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
  // The kit's, then each of its own components', each in its folder of components/ui/, then the rest.
  const own = [...new Bun.Glob('components/ui/*/*.css').scanSync({ cwd: folder })].sort().map(file => `${folder}/${file}`)
  const css = [...ui?.styles ?? [], ...own, ...styles]
  const stylesheet = css.length > 0 ? stylesheetOf(css) : null
  if (stylesheet) {
    await stylesheet.now()
    router.get(`${STYLESHEET}/:hash`, async request => {
      // Kept for good at the path of what it says now; at another, a page painted before it changed, not kept.
      const current = new URL(request.url).pathname.endsWith(`/${(await stylesheet.now()).hash}.css`)
      const headers = { 'content-type': 'text/css; charset=utf-8', 'cache-control': current ? IMMUTABLE : 'no-cache', 'vary': 'accept-encoding' }
      // Gzipped to whoever takes it so, as every browser does: a tenth of what it weighs.
      if (takesGzip(request.headers.get('accept-encoding'))) {
        return new Response(await stylesheet.gzipped(), { headers: { ...headers, 'content-encoding': 'gzip' } })
      }
      const { css } = await stylesheet.now()
      return new Response(css, { headers })
    }, { public: true })
  }
  // Datastar, from newt and not a CDN: it works offline, and always at the version newt was tested with. Imported here,
  // not at the top: @newt-js/html is optional, and a backend without pages never loads it.
  const { DATASTAR_FILE, DATASTAR_VERSION, Html } = await import('@newt-js/html')
  // Its version in the path, so a browser keeps it until it changes.
  const datastar = `/_newt/datastar@${DATASTAR_VERSION}.js`
  router.get(datastar, () => new Response(Bun.file(DATASTAR_FILE), {
    headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': IMMUTABLE },
  }), { public: true })
  const answering: Answering = { authenticate, stylesheet, prefix, modules, datastar: `${prefix}${datastar}` }
  const livePages = new LivePages()
  await writePagesGen(folder, [...at('page.tsx').values()].map(file => routeOfPage(file, '')), prefix)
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
      isPage: true,
    }
    // Who may see it is its guards' to say, not the router's.
    router.get(path, request => answer(found, request, answering), { public: true })
    // Its live stream, opened by the page once it is loaded: guarded as it, and open while it is.
    const live: FoundPage = {
      paint: props => livePages.stream(new URL(props.request.url).pathname.slice(`${prefix}${LIVE}`.length) || '/', props),
      layouts: [],
      guards: found.guards,
      fromDatastar: true,
    }
    router.get(`${LIVE}${path}`, request => answer(live, request, answering), { public: true })
  }
  const regions = new Map<string, string>()
  for (const file of files.filter(each => /\.region\.tsx?$/.test(each)).sort()) {
    const above = foldersAbove(folderOf(file))
    const fileGuards = await Promise.all(above.flatMap(each => guards.has(each) ? [exported<Guard>(guards.get(each)!, 'guard')] : []))
    for (const exportedRegion of Object.values(await import(`${folder}/${file}`) as Record<string, unknown>).filter(isRegion)) {
      const definition = definitionOf(exportedRegion)
      const other = regions.get(definition.name)
      if (other) {
        throw new Error(`${other} and ${file} both give a region named ${definition.name}: a region's name is its id, one per page`)
      }
      regions.set(definition.name, file)
      // A region is a page of its own, with no layout: its element alone, for Datastar to put where its id is.
      const found: FoundPage = {
        paint: props => {
          const url = new URL(props.request.url)
          // An item's key, and the token of the row that asks for more, name elements: as an id, or a 400.
          const key = url.searchParams.get(KEY) ?? undefined
          for (const each of [key, url.searchParams.get(APPEND) || undefined]) {
            if (each !== undefined && !ITEM_KEY.test(each)) {
              throw new MalformedBody(new Error('An item\'s key holds only letters, digits, hyphens and underscores'))
            }
          }
          // The page's signals, and over them, for this request alone, what its page gave it and what it knew as it
          // painted it.
          const sent = signalsOf(props.request)
          const given = url.searchParams.has(INPUT) || url.searchParams.has(PIN)
            ? { ...typeof sent === 'object' && sent !== null ? sent : {}, ...inputOf(url, PIN), ...inputOf(url) }
            : sent
          // Painted whole, what its page gave it stays, for the next time.
          const whole = key === undefined && !url.searchParams.has(APPEND)
          return paintRegion(definition, given, { ...props, key }, whole ? inputOf(url, PIN) : {})
        },
        layouts: [],
        guards: fileGuards,
        region: definition.name,
        fromDatastar: true,
      }
      router.get(`${REGIONS}/${definition.name}`, request => answer(found, request, answering), { public: true })
      servedAt(definition, `${prefix}${REGIONS}/${definition.name}`)
      // Painted again, in every page open that shows it, once its context publishes an event it names.
      for (const [event, which] of definition.on) {
        if (!context) {
          throw new Error(`The region ${definition.name} is painted again on ${event}, but its pages were given no context: pagesAt(…, { context })`)
        }
        context.base.bus.subscribe(event, published => livePages.repaint(definition.name, ({ path, props: { params, actor } }) => which(published, { path, params, actor })))
      }
    }
  }
  for (const file of files.filter(each => each.endsWith('.action.ts')).sort()) {
    const above = foldersAbove(folderOf(file))
    const fileGuards = await Promise.all(above.flatMap(each => guards.has(each) ? [exported<Guard>(guards.get(each)!, 'guard')] : []))
    for (const [name, exportedAction] of Object.entries(await import(`${folder}/${file}`) as Record<string, unknown>)) {
      if (!isAction(exportedAction)) {
        continue
      }
      const { input, run } = definitionOfAction(exportedAction)
      const path = `${ACTIONS}/${file.slice(0, -'.action.ts'.length)}/${name}`
      const formId = formIdAt(`${prefix}${path}`)
      const signalsName = signalsNameAt(path)
      const fields = fieldsOf(input)
      // Its errors, painted in the alerts of its form; done, every alert emptied. What it changed is painted again by
      // what listens to its use case.
      const found: FoundPage = {
        paint: async ({ modules: given, actor, request }) => {
          // Its own signals, those of its form, and what the page sent with it as it painted it.
          const url = new URL(request.url)
          const sent = { ...ownSignalsOf(await sentSignalsOf(request), signalsName), ...inputOf(url) }
          // A <Form> has alerts to paint its errors in, and to empty once it is done; a button has none.
          const fromForm = url.searchParams.has(FORM)
          let result: unknown
          try {
            result = await run(input.parse(sent), { modules: given, actor, request })
          } catch (error) {
            const errors = fromForm ? errorsOf(error) : undefined
            if (errors === undefined) {
              throw error
            }
            return eventStream(...await errorEvents(formId, fields, errors))
          }
          if (result instanceof Response || result instanceof Html) {
            throw new Error(`The action ${name} of ${file} answers a page of its own: an action answers nothing. What it changed is painted again by the regions that listen to its events; what is not an event, as a dialog closed, is its form's done`)
          }
          return eventStream(...fromForm ? await errorEvents(formId, fields, new Map()) : [], ...doneOf(request))
        },
        layouts: [],
        guards: fileGuards,
        fromDatastar: true,
      }
      router.post(path, request => answer(found, request, answering), { public: true })
      actionServedAt(definitionOfAction(exportedAction), `${prefix}${path}`)
    }
  }
  return router
}

/** The signals Datastar sends with a POST, as JSON in its body: none, with an empty one. */
async function sentSignalsOf(request: Request): Promise<unknown> {
  const sent = await request.text()
  if (sent.trim() === '') {
    return {}
  }
  try {
    return JSON.parse(sent)
  } catch (error) {
    throw new MalformedBody(error)
  }
}

/** An action's own signals among those of the page: those under its name, if they are an object. */
function ownSignalsOf(signals: unknown, name: string): Record<string, unknown> {
  const own = typeof signals === 'object' && signals !== null ? (signals as Record<string, unknown>)[name] : undefined
  return typeof own === 'object' && own !== null && !Array.isArray(own) ? own as Record<string, unknown> : {}
}

/** Whether an Accept-Encoding takes gzip: named, and not with q=0. */
function takesGzip(header: string | null): boolean {
  return (header ?? '').split(',').some((each) => {
    const [coding, ...parameters] = each.split(';').map(part => part.trim().toLowerCase())
    const q = parameters.find(part => part.startsWith('q='))
    return coding === 'gzip' && (q === undefined || Number(q.slice(2)) > 0)
  })
}

/** What the page sent with an action as it painted it, as its `post` put it in the query: an object, or a 400. */
function inputOf(url: URL, name: string = INPUT): Record<string, unknown> {
  const input = url.searchParams.get(name)
  if (input === null) {
    return {}
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(input)
  } catch (error) {
    throw new MalformedBody(error)
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new MalformedBody(new Error('The input of an action is an object'))
  }
  return parsed as Record<string, unknown>
}

/** What the page takes once an action is done, as its `post` put it in the query: a patch of its signals, if any. */
function doneOf(request: Request): string[] {
  const done = new URL(request.url).searchParams.get(DONE)
  if (done === null) {
    return []
  }
  try {
    const signals: unknown = JSON.parse(done)
    if (typeof signals === 'object' && signals !== null && !Array.isArray(signals)) {
      return [patchSignals(signals as Record<string, unknown>)]
    }
  } catch {
    // Not JSON: no patch, as for any other value. The action is done all the same.
  }
  return []
}

/** The signals Datastar sends with a GET, as JSON in its `datastar` parameter: none, without it. */
function signalsOf(request: Request): unknown {
  const sent = new URL(request.url).searchParams.get('datastar')
  if (sent === null) {
    return {}
  }
  try {
    return JSON.parse(sent)
  } catch (error) {
    throw new MalformedBody(error)
  }
}

type Answering = { authenticate: Authenticator | undefined, stylesheet: Stylesheet | null, prefix: string, modules: PageModules, datastar: string }

async function answer({ paint, layouts, guards, region, fromDatastar, isPage }: FoundPage, request: HttpRequest, { authenticate, stylesheet, prefix, modules, datastar }: Answering): Promise<Response> {
  const actor = authenticate ? await authenticate(request) : null
  const href = stylesheet ? `${prefix}${STYLESHEET}/${(await stylesheet.now()).hash}.css` : null
  const live = isPage ? `${prefix}${LIVE}${new URL(request.url).pathname.slice(prefix.length)}` : null
  const props: PageProps = { request, params: request.params as Record<string, string>, actor, stylesheet: href, datastar, live, modules }
  const run = async () => {
    for (const each of guards) {
      const stopped = await each(props)
      if (stopped) {
        // A region is asked for by Datastar, from its page: sent elsewhere, the browser loads its page again, whose own
        // guards send it on, back to that page and not to the region.
        return fromDatastar && stopped.status >= 300 && stopped.status < 400 ? eventStream(reloadPage()) : stopped
      }
    }
    const painted = await paint(props)
    if (painted instanceof Response) {
      return painted
    }
    if (region !== undefined) {
      // Appending: what is inside its element, added at the end of the one in the page. Else its element alone, for
      // Datastar to put where its id is.
      const query = new URL(request.url).searchParams
      const key = query.get(KEY)
      if (key !== null) {
        return eventStream(...itemEvents(region, key, painted.toString(), query.has(PRESENT), patchElements))
      }
      // The next page of a list that grows: in place of the row that asked for it, if it is still there.
      const more = query.get(APPEND)
      if (more) {
        return eventStream(patchElements(insideOf(painted.toString(), region), { selector: `#${region} > [${MORE}="${more}"]`, mode: 'replace' }))
      }
      return query.has(APPEND)
        ? eventStream(patchElements(insideOf(painted.toString(), region), { selector: `#${region}`, mode: 'append' }))
        : eventStream(patchElements(painted.toString()))
    }
    let framed: Promise<Html> = Promise.resolve(painted)
    for (const each of layouts.toReversed()) {
      framed = Promise.resolve(each({ ...props, children: framed }))
    }
    return htmlAnswer(withUrlSignals((await framed).toString(), urlSignalsOf(props)))
  }
  // Its regions read the page they are painted in: its modules, its actor and its request.
  const inThisPage = () => inPage(props, run)
  return actor ? runAsActor(actor, inThisPage) : inThisPage()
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
