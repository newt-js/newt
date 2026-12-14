import type { Html }           from '@newt-js/html'
import { urlLiteral }          from '@newt-js/html'
import { z }                   from 'zod'
// --------------------------------------------------------
import { MalformedBody }       from '../../../../application/http/errors'
import type { HttpRoute }      from '../../../../application/http/router/route-options'
import type { RouteAt }        from '../../../../application/http/router/route-options'
import { TO_ROUTE }            from '../../../../application/http/router/route-options'
import type { PublishedEvent } from '../../../../domain/events/event/event-record'
import { INPUT }               from '../action/action'
import { inputOf }             from '../action/action'
import { queryValueOf }        from '../action/action'
import type { PatchMode }      from '../datastar-events/datastar-events'
import { REPAINT }             from '../datastar-events/datastar-events'
import { eventStream }         from '../datastar-events/datastar-events'
import { patchElements }       from '../datastar-events/datastar-events'
import { ITEM_KEY }            from '../live/live'
import { currentPage }         from '../page-scope/page-scope'
import type { PageModules }    from '../page/page'
import type { PageProps }      from '../page/page'
import { filled }              from '../pages-setup/pages-setup'
import { setupAt }             from '../pages-setup/pages-setup'
import { takeName }            from '../pages-setup/pages-setup'

/** What a region's render is given beside its signals: the modules of its context, who asks, the request and its params. */
export type RegionProps<Modules = PageModules> = Pick<PageProps<Modules>, 'modules' | 'actor' | 'request' | 'params'> & {
  /**
   * The key of the one item it is asked to paint alone, as an event said it: it paints that one, as it would paint it
   * among the rest, or none, if it is not one of those it shows. Undefined, painted whole.
   */
  key?: string | undefined
}

/** A page open, as a region's events are told to it: its path, its params and who has it open. */
export type OpenPage = { path: string, params: Record<string, string>, actor: PageProps['actor'] }

/**
 * Which pages open an event has paint a region again, and how: for each one, `true` the region whole; the key of one
 * of its items, that item alone; `false`, nothing.
 */
export type RepaintsOn = (event: PublishedEvent, page: OpenPage) => boolean | string | null | undefined

/** What a region's signals may be: an object, as Datastar sends them. */
type Signals = z.ZodType<Record<string, unknown>>

export type RegionOptions<S extends Signals, Modules> = {
  /**
   * What it needs of the browser, as Datastar's signals: parsed with this schema, which keeps only its own and fills
   * in its defaults. None, without it.
   */
  signals?: S
  /**
   * The events it is painted again on, as a module publishes them: `['contact.created', 'contact.updated']`. Once one
   * is published, every page open that shows it paints it again, with its signals as they are there. None, without it.
   *
   * By each event, which pages, and how: `{ 'contact.*': (event, page) => event.payload.id }` has each page that shows
   * it paint again the one item with that key, as `item(key)` marked it, and only it; `true`, the region whole; `false`,
   * nothing, for a page an event is not for: `(event, page) => event.payload.id === page.params.contactId`.
   */
  on?: string[] | Record<string, RepaintsOn>
  /**
   * Its signals are kept in its page's URL, as its query: `/contacts?kind=person&search=ana`, for a link to show what
   * the one who shared it saw. Painted in its page, it reads them from there; changed in the browser, the URL says them
   * again, without the ones at their default. They come from the URL as text: its schema takes strings, as `z.enum(['', 'archived'])`; not `z.coerce.boolean()`,
   * which takes `false` as true. One that does not parse is left out, as if it were not there.
   * Only some of them, by their names: `url: ['search', 'kind']`.
   */
  url?: boolean | ReadonlyArray<keyof z.input<S> & string>
  /** What it paints: one element, to which newt gives the region's name as its id. */
  render: (signals: z.output<S>, props: RegionProps<Modules>) => Html | Promise<Html>
}

/** A region as newt keeps it: its name, its schema and its render. */
export type RegionDefinition = {
  name: string
  signals: Signals
  on: ReadonlyArray<readonly [event: string, which: RepaintsOn]>
  /** The names of its signals kept in its page's URL: none, unless it says url. */
  url: string[]
  render: (signals: Record<string, unknown>, props: RegionProps) => Html | Promise<Html>
}

const DEFINITION: unique symbol = Symbol('newt.region')

/**
 * A region, as a component: `<ContactRows />` paints it in a page, with its signals as they start. Registered as a GET
 * on the pages' router, `page.get('/rows', ContactRowsRegion)`, it is painted again there, on its own.
 */
export type Region<S extends Signals = Signals> = ((props: Partial<z.input<S>>) => Promise<Html>) & {
  readonly [DEFINITION]: RegionDefinition
  readonly [TO_ROUTE]: (at: RouteAt) => HttpRoute
}

/** Its name is its id and part of its path: lower case, with hyphens. */
const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** The tag its HTML opens with, and whether that tag already has an id. */
const OPENING = /^<([a-zA-Z][\w-]*)((?:\s[^>]*)?)>/

/**
 * A region: a piece of a page with a name, painted again on its own, without painting the page. newt gives the element
 * it paints the name as its id. Registered with get on the pages' router, it is painted again at that path, behind the
 * middleware of its group, and by the events it names in every page open that shows it: a page never writes either.
 */
export function region<S extends Signals = z.ZodObject<{}>, Modules = PageModules>(name: string, { signals, on = [], url = false, render }: RegionOptions<S, Modules>): Region<S> {
  const always: RepaintsOn = () => true
  if (!NAME.test(name)) {
    throw new Error(`The region ${name}: a region's name is its id, in lower case with hyphens, as contact-rows`)
  }
  if (url && !(signals instanceof z.ZodObject)) {
    throw new Error(`The region ${name} keeps its signals in the URL, but has none named: its signals are a z.object`)
  }
  const definition: RegionDefinition = {
    name,
    signals: signals ?? z.object({}),
    on: Array.isArray(on) ? on.map(event => [event, always] as const) : Object.entries(on),
    url: url === true ? Object.keys((signals as unknown as z.ZodObject).shape) : url === false ? [] : [...url],
    render: render as RegionDefinition['render'],
  }
  const component = async (given: Partial<z.input<S>>) => {
    const page = currentPage()
    if (!page) {
      throw new Error(`The region ${name} is painted outside a page: a region is painted by a page, or by its endpoint`)
    }
    const { children: _, ...values } = given as Record<string, unknown>
    // What its page gives it stays: painted again on its own, it asks for itself with it.
    return paintRegion(definition, { ...fromUrl(definition, page.request), ...values }, page, values)
  }
  const toRoute = (at: RouteAt): HttpRoute => {
    if (at.method !== 'GET') {
      throw new Error(`The region ${name} is painted again by a GET, but it is registered at ${at.method} ${at.path || '/'}: register it with get`)
    }
    const setup = setupAt(at, `The region ${name}`)
    takeName(setup, name, `the region at ${at.path || '/'}`)
    endpoints.set(definition, at.path)
    // Painted again, in every page open that shows it, once its context publishes an event it names: on any of its
    // instances, as they share a cluster; and whole, in every page open on this instance, once it may have missed some
    // of them. Once per router it is registered on, as a context makes its pages once: a router made again for the same
    // context, as a test may, subscribes again, and what the older one hears it repaints in its own pages open, none.
    for (const [event, which] of definition.on) {
      if (!setup.context) {
        throw new Error(`The region ${name} is painted again on ${event}, but its pages were given no context: pagesAt(…, { context })`)
      }
      setup.context.base.bus.subscribe(event, published => setup.live.repaint(name, ({ path, props: { params, actor } }) => which(published, { path, params, actor })), {
        strategy: 'broadcast',
        missed: () => setup.live.repaint(name),
      })
    }
    return request => answerRegion(definition, request)
  }
  return Object.assign(component, { [DEFINITION]: definition, [TO_ROUTE]: toRoute })
}

/**
 * A region painted on its own, as Datastar asks for it: whole, for Datastar to put where its id is; one item alone;
 * or what is inside it, added at the end of the one in the page.
 */
async function answerRegion(definition: RegionDefinition, request: Request): Promise<Response> {
  const { name } = definition
  const props = currentPage()!
  const url = new URL(request.url)
  // An item's key, and the token of the row that asks for more, name elements: as an id, or a 400.
  const key = url.searchParams.get(KEY) ?? undefined
  const more = url.searchParams.get(APPEND) || undefined
  for (const each of [key, more]) {
    if (each !== undefined && !ITEM_KEY.test(each)) {
      throw new MalformedBody(new Error('An item\'s key holds only letters, digits, hyphens and underscores'))
    }
  }
  // The page's signals, and over them, for this request alone, what its page gave it and what it knew as it painted it.
  const sent = signalsOf(url)
  const given = url.searchParams.has(INPUT) || url.searchParams.has(PIN)
    ? { ...typeof sent === 'object' && sent !== null ? sent : {}, ...inputOf(url, PIN), ...inputOf(url) }
    : sent
  // Painted whole, what its page gave it stays, for the next time.
  const whole = key === undefined && !url.searchParams.has(APPEND)
  const painted = (await paintRegion(definition, given, { ...props, key }, whole ? inputOf(url, PIN) : {})).toString()
  if (key !== undefined) {
    return eventStream(...itemEvents(name, key, painted, url.searchParams.has(PRESENT), patchElements))
  }
  // The next page of a list that grows: in place of the row that asked for it, if it is still there.
  if (more) {
    return eventStream(patchElements(insideOf(painted, name), { selector: `#${name} > [${MORE}="${more}"]`, mode: 'replace' }))
  }
  return url.searchParams.has(APPEND)
    ? eventStream(patchElements(insideOf(painted, name), { selector: `#${name}`, mode: 'append' }))
    : eventStream(patchElements(painted))
}

/** The signals Datastar sends with a GET, as JSON in its `datastar` parameter: none, without it. */
function signalsOf(url: URL): unknown {
  const sent = url.searchParams.get('datastar')
  if (sent === null) {
    return {}
  }
  try {
    return JSON.parse(sent)
  } catch (error) {
    throw new MalformedBody(error)
  }
}

/** Whether a value a file exports is a region. */
export function isRegion(value: unknown): value is Region {
  return typeof value === 'function' && DEFINITION in value
}

/** What newt keeps of a region. */
export function definitionOf(region: Region): RegionDefinition {
  return region[DEFINITION]
}

/**
 * A region painted with these signals, parsed with its schema, its element given its name as id. One painted again on
 * events also listens, on its window, for newt to say so: then it asks its endpoint for itself, with what its page gave
 * it, `pinned`, as `<ContactSheet contactId={…} />` does, over the page's signals: kept on its element, as data-pinned.
 */
export async function paintRegion(definition: RegionDefinition, given: unknown, props: RegionProps, pinned: Record<string, unknown> = {}): Promise<Html> {
  const { modules, actor, request, params, key } = props
  const { name, signals, on, url, render } = definition
  const parsed = signals.parse(given)
  if (url.length > 0) {
    keptInUrl(props, definition, parsed)
  }
  const painted = (await render(parsed, { modules, actor, request, params, key })).toString().trimStart()
  const opening = OPENING.exec(painted)
  if (!opening) {
    throw new Error(`The region ${name} paints no element: it paints one, as <tbody>…</tbody>, which is given its id`)
  }
  if (/\sid=/.test(opening[2]!)) {
    throw new Error(`The region ${name} paints an element with an id of its own: newt gives it its name, ${name}`)
  }
  // Imported here: @newt-js/html is a dependency, loaded only as a backend with pages runs.
  const { Html } = await import('@newt-js/html')
  const endpoint = endpointOf(definition, params)
  // Its items, each by its key: the one an event names is asked for alone, and said whether the page has it. With no
  // other, all of it: empty, it says so as it does, and its last one taken away, it says it is empty.
  // What its page gave it, kept on its element: what it asks for itself with, live or refreshed.
  const pins = Object.keys(pinned).length > 0 ? ` ${PINNED}="&amp;${PIN}=${queryValueOf(pinned)}"` : ''
  // Its key, whatever it holds, escaped as the URL's and as the selector's: no key ends either.
  const one = `'&amp;${KEY}=' + encodeURIComponent(evt.detail.key) + (el.querySelector('[${ITEM}=&quot;' + CSS.escape(evt.detail.key) + '&quot;]') ? '&amp;${PRESENT}' : '')`
  const other = `el.querySelector('[${ITEM}]:not([${ITEM}=&quot;' + CSS.escape(evt.detail.key) + '&quot;])')`
  const listening = on.length > 0
    ? ` data-on:${REPAINT}__window="evt.detail.region === '${name}' &amp;&amp; @get(${urlLiteral(`${endpoint}?`).replaceAll('&', '&amp;')} + (el.dataset.pinned ?? '') + (evt.detail.key &amp;&amp; ${other} ? ${one} : ''))"`
    : ''
  return new Html(`<${opening[1]} id="${name}"${pins}${listening}${opening[2]}>${painted.slice(opening[0].length)}`)
}

/** Where each region is painted again, as it is registered: its whole path, `:params` in it. */
const endpoints = new WeakMap<RegionDefinition, string>()

/**
 * Where a region is painted again, its params those of the page it is painted in: one registered nowhere stops it,
 * as a page that shows it could never paint it again.
 */
function endpointOf(definition: RegionDefinition, params: Record<string, string>): string {
  const path = endpoints.get(definition)
  if (path === undefined) {
    throw new Error(`The region ${definition.name} is painted, but registered nowhere: register it on its page's routes, as page.get('/${definition.name}', …Region)`)
  }
  return filled(path, params, `The region ${definition.name}`)
}

/** Where a region is painted again from the page painted now: its path, its params filled. */
export function endpointOfRegion(region: Region<any>): string {
  return endpointOf(definitionOf(region), currentPage()?.params ?? {})
}

export type RefreshOptions<S extends Signals = Signals> = {
  /**
   * Adds what it paints now below what is there, instead of painting it again: the next page of its rows, for a list
   * that grows as one scrolls. Its element is kept; only what is inside it is added.
   */
  append?: boolean
  /**
   * Values of its signals for this request alone, over those of the page: what the page knew as it painted it, as the
   * cursor of its next page. They are never signals of the page, nor in its URL.
   */
  input?: Partial<z.input<S>>
}

/** The query that asks a region's endpoint to append: bare, below what is there; with the token of more(), in place of its row. */
export const APPEND = 'append'

/** The query that carries what a page gave a region, as its element keeps it. */
export const PIN = 'pinned'

/** The attribute of a region's element that keeps what its page gave it. */
export const PINNED = 'data-pinned'

/**
 * What has Datastar paint a region again, for a `data-on:…` of the page: `@get` of its endpoint, which sends the page's
 * signals and puts the element it answers where the region's id is. `on('input', refresh(ContactRows))`.
 */
export function refresh<S extends Signals>(region: Region<S>, { append = false, input }: RefreshOptions<S> = {}): string {
  const { name } = definitionOf(region)
  return asking(name, endpointOfRegion(region), [...append ? [APPEND] : [], ...input === undefined ? [] : [`${INPUT}=${queryValueOf(input)}`]])
}

/** `@get` of a region's endpoint with this query, and what its page gave it, as its element keeps it. */
function asking(name: string, path: string, query: string[]): string {
  return `@get(${urlLiteral(`${path}?${query.join('&')}`)} + (document.getElementById('${name}')?.dataset.pinned ?? ''))`
}

/** The attribute that marks the row that asks for a region's next page: what that page, once it comes, takes the place of. */
export const MORE = 'data-more'

/**
 * The last row of a region that grows as one scrolls, while there are more: as it comes into view, it asks for the
 * next page, as `input` says which, and that page takes its place, with a row like it at its end if there are more.
 * `<Row {...more(ContactRows, { cursor, search, kind, state })}>`. Put in `input` what the page is of, its search and
 * tabs, beside its cursor: a page that comes once they changed, and the rows with them, finds its row no longer there,
 * and is not painted.
 */
export function more<S extends Signals>(region: Region<S>, input: Partial<z.input<S>>): { [MORE]: string, 'data-on-intersect__once': string } {
  const { name } = definitionOf(region)
  const path = endpointOfRegion(region)
  const token = Bun.hash(JSON.stringify(input)).toString(36)
  return { [MORE]: token, 'data-on-intersect__once': asking(name, path, [`${APPEND}=${token}`, `${INPUT}=${queryValueOf(input)}`]) }
}

/** What is inside a region's element, painted with its id: what is appended to it. */
export function insideOf(painted: string, name: string): string {
  const opening = OPENING.exec(painted)!
  const closing = painted.lastIndexOf('</')
  if (closing < opening[0].length) {
    throw new Error(`The region ${name} is appended to, but its element holds nothing: it paints one with its rows inside`)
  }
  return painted.slice(opening[0].length, closing)
}

/** The signals of a region kept in the URL, as its page's query says them: only those there. */
function fromUrl({ url, signals }: RegionDefinition, request: Request): Record<string, string> {
  const query = new URL(request.url).searchParams
  const { shape } = signals as unknown as z.ZodObject
  // One that does not parse, as a link edited by hand, is left out: the page paints as it would without it.
  return Object.fromEntries(url.filter(each => query.has(each) && (shape[each] as z.ZodType).safeParse(query.get(each)).success).map(each => [each, query.get(each)!]))
}

/** The signal kept in the URL: its value as its page was painted, and the one that leaves it out of the URL. */
export type UrlSignal = { value: unknown, otherwise: string }

const inUrl = new WeakMap<RegionProps, Map<string, UrlSignal>>()

function keptInUrl(props: RegionProps, { signals, url }: RegionDefinition, parsed: Record<string, unknown>): void {
  const kept = inUrl.get(props) ?? new Map<string, UrlSignal>()
  inUrl.set(props, kept)
  const { shape } = signals as unknown as z.ZodObject
  for (const each of url) {
    const fallback = (shape[each] as z.ZodType).safeParse(undefined)
    kept.set(each, { value: parsed[each], otherwise: fallback.success ? String(fallback.data ?? '') : '' })
  }
}

/**
 * The signals its regions keep in the URL, of a page painted: given to its body, for the browser to start with them and
 * say them again in its URL as they change. None, for a page with no such region.
 */
export function urlSignalsOf(props: RegionProps): ReadonlyMap<string, UrlSignal> {
  return inUrl.get(props) ?? new Map()
}

const ATTRIBUTE: Record<string, string> = { '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' }

const attribute = (text: string) => text.replace(/[&"<>]/g, each => ATTRIBUTE[each]!)

/**
 * The page painted, its <body> given the signals its regions keep in the URL: data-signals, for the browser to start
 * with them before any control binds them, and data-effect, which says them again in the URL, replacing it, as they
 * change. The page as it was, with none.
 */
export function withUrlSignals(page: string, kept: ReadonlyMap<string, UrlSignal>): string {
  if (kept.size === 0) {
    return page
  }
  const body = /<body(?=[\s>])/.exec(page)
  if (!body) {
    return page
  }
  const values = Object.fromEntries([...kept].map(([name, { value }]) => [name, value]))
  const said = [...kept].map(([name, { otherwise }]) =>
    `String($${name} ?? '') === ${JSON.stringify(otherwise)} ? query.delete(${JSON.stringify(name)}) : query.set(${JSON.stringify(name)}, $${name})`)
  const effect = [
    'const query = new URLSearchParams(location.search)',
    ...said,
    "history.replaceState(history.state, '', location.pathname + (query.size > 0 ? '?' + query : '') + location.hash)",
  ].join('; ')
  const attributes = ` data-signals="${attribute(JSON.stringify(values))}" data-effect="${attribute(effect)}"`
  const at = body.index + body[0].length
  return page.slice(0, at) + attributes + page.slice(at)
}

/** The attribute that marks an item of a region with its key: what an event that names that key paints again alone. */
export const ITEM = 'data-item'

/** The query of a region asked for one item alone: its key. */
export const KEY = 'key'

/** The query of a region asked for one item alone, when the page has it already. */
export const PRESENT = 'present'

/** The attribute that says where an item goes, painted alone, in a page that has it not. */
export const PLACE = 'data-place'

const PLACED = /\sdata-place="([^"]*)"/

/**
 * Where an item painted alone goes in a page that has it not: `first`, at the top, its default; `last`, at the end,
 * once the page has all of them; before the item with that key, as the list sorts them. Where that is not there, as it
 * is in a page not yet loaded, it is not painted: it comes with its page.
 */
export type ItemPlace = 'first' | 'last' | { before: string }

/**
 * Marks an item of a region, a row, with its key: an event whose region says that key paints it again alone, and the
 * rest stays as it is. `<Row {...item(contact.id)}>`. Its key: letters, digits, hyphens and underscores, as an id's.
 * Painted alone, `place` says where it goes in a page that has it not yet.
 */
export function item(key: string, place: ItemPlace = 'first'): { [ITEM]: string, [PLACE]?: string } {
  for (const each of [key, ...typeof place === 'object' ? [place.before] : []]) {
    if (!ITEM_KEY.test(each)) {
      throw new Error(`The item ${JSON.stringify(each)}: an item's key holds only letters, digits, hyphens and underscores, as an id`)
    }
  }
  return place === 'first' ? { [ITEM]: key } : { [ITEM]: key, [PLACE]: place === 'last' ? 'last' : `before:${place.before}` }
}

/**
 * What a region asked for one item alone answers, from what it painted: that item instead of the one the page has, or
 * where its place says if the page has it not; and if it painted none, as the item is no longer one it shows, the one
 * the page has taken away. It paints that item, or none: another is a mistake of its render.
 */
export function itemEvents(name: string, key: string, painted: string, present: boolean, patch: (html: string, options: { selector: string, mode: PatchMode }) => string): string[] {
  const inside = insideOf(painted, name).trim()
  const selector = `#${name} > [${ITEM}="${key}"]`
  if (inside === '') {
    return present ? [patch('', { selector, mode: 'remove' })] : []
  }
  const keys = [...inside.matchAll(/\sdata-item="([^"]*)"/g)].map(each => each[1])
  if (keys.length !== 1 || keys[0] !== key) {
    throw new Error(`The region ${name}, asked for its item ${key} alone, paints ${keys.length === 0 ? 'no item' : `the items ${keys.join(', ')}`}: it paints that one, marked with item(key), or nothing`)
  }
  const place = PLACED.exec(inside)?.[1]
  const alone = inside.replace(PLACED, '')
  if (present) {
    return [patch(alone, { selector, mode: 'outer' })]
  }
  if (place === undefined) {
    return [patch(alone, { selector: `#${name}`, mode: 'prepend' })]
  }
  // At the end only if the page has every one: else its last is the row that asks for more, and it comes with them.
  return place === 'last'
    ? [patch(alone, { selector: `#${name} > [${ITEM}]:last-child`, mode: 'after' })]
    : [patch(alone, { selector: `#${name} > [${ITEM}="${place.slice('before:'.length)}"]`, mode: 'before' })]
}
