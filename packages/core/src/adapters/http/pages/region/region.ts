import type { Html }           from '@newt-js/html'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { PublishedEvent } from '../../../../domain/events/event/published-event'
import { INPUT }               from '../action/action'
import { queryValueOf }        from '../action/action'
import { REPAINT }             from '../datastar-events/datastar-events'
import { ITEM_KEY }            from '../live/live'
import type { LivePage }       from '../live/live'
import { currentPage }         from '../page-scope/page-scope'
import type { PageModules }    from '../page/page'
import type { PageProps }      from '../page/page'

/** What a region's render is given beside its signals: the modules of its context, who asks, and the request. */
export type RegionProps<Modules = PageModules> = Pick<PageProps<Modules>, 'modules' | 'actor' | 'request'> & {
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
   * again, without the ones at their default. They come from the URL as text: its schema takes strings, or coerces them.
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

/** A region, as a component: `<ContactRows />` paints it in a page, with its signals as they start. */
export type Region<S extends Signals = Signals> = ((props: Partial<z.input<S>>) => Promise<Html>) & { readonly [DEFINITION]: RegionDefinition }

/** Its name is its id and part of its path: lower case, with hyphens. */
const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** The tag its HTML opens with, and whether that tag already has an id. */
const OPENING = /^<([a-zA-Z][\w-]*)((?:\s[^>]*)?)>/

/**
 * A region: a piece of a page with a name, painted again on its own, without painting the page. newt gives the element
 * it paints the name as its id, and an endpoint that paints it again: a page never writes either.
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
  return Object.assign(component, { [DEFINITION]: definition })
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
 * it, `pinned`, as `<ContactSheet contactId={…} />` does, over the page's signals.
 */
export async function paintRegion(definition: RegionDefinition, given: unknown, props: RegionProps, pinned: Record<string, unknown> = {}): Promise<Html> {
  const { modules, actor, request, key } = props
  const { name, signals, on, url, render } = definition
  const parsed = signals.parse(given)
  if (url.length > 0) {
    keptInUrl(props, definition, parsed)
  }
  const painted = (await render(parsed, { modules, actor, request, key })).toString().trimStart()
  const opening = OPENING.exec(painted)
  if (!opening) {
    throw new Error(`The region ${name} paints no element: it paints one, as <tbody>…</tbody>, which is given its id`)
  }
  if (/\sid=/.test(opening[2]!)) {
    throw new Error(`The region ${name} paints an element with an id of its own: newt gives it its name, ${name}`)
  }
  // Imported here: @newt-js/html is optional, and a backend without pages never loads it.
  const { Html } = await import('@newt-js/html')
  const endpoint = endpoints.get(definition)
  // Its items, each by its key: the one an event names is asked for alone, and said whether the page has it. With no
  // other, all of it: empty, it says so as it does, and its last one taken away, it says it is empty.
  const asked = Object.keys(pinned).length > 0 ? `${endpoint}?${INPUT}=${queryValueOf(pinned)}` : endpoint
  const one = `'${asked === endpoint ? '?' : '&amp;'}${KEY}=' + evt.detail.key + (el.querySelector('[${ITEM}=&quot;' + evt.detail.key + '&quot;]') ? '&amp;${PRESENT}' : '')`
  const other = `el.querySelector('[${ITEM}]:not([${ITEM}=&quot;' + evt.detail.key + '&quot;])')`
  const listening = on.length > 0 && endpoint !== undefined
    ? ` data-on:${REPAINT}__window="evt.detail.region === '${name}' &amp;&amp; @get('${asked}' + (evt.detail.key &amp;&amp; ${other} ? ${one} : ''))"`
    : ''
  return new Html(`<${opening[1]} id="${name}"${listening}${opening[2]}>${painted.slice(opening[0].length)}`)
}

/** Where each region is painted again, as pagesAt serves it: under its pages' prefix. */
const endpoints = new WeakMap<RegionDefinition, string>()

/** That pagesAt paints this region again at this path. */
export function servedAt(definition: RegionDefinition, path: string): void {
  endpoints.set(definition, path)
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

/** The query that asks a region's endpoint to append. */
export const APPEND = 'append'

/**
 * What has Datastar paint a region again, for a `data-on:…` of the page: `@get` of its endpoint, which sends the page's
 * signals and puts the element it answers where the region's id is. `on('input', refresh(ContactRows))`.
 */
export function refresh<S extends Signals>(region: Region<S>, { append = false, input }: RefreshOptions<S> = {}): string {
  const { name } = definitionOf(region)
  const path = endpoints.get(definitionOf(region))
  if (path === undefined) {
    throw new Error(`The region ${name} has no endpoint: it is painted again only when a *.region.tsx in the pages' folder exports it`)
  }
  const query = [...append ? [APPEND] : [], ...input === undefined ? [] : [`${INPUT}=${queryValueOf(input)}`]]
  return `@get('${path}${query.length > 0 ? `?${query.join('&')}` : ''}')`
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
function fromUrl({ url }: RegionDefinition, request: Request): Record<string, string> {
  const query = new URL(request.url).searchParams
  return Object.fromEntries(url.filter(each => query.has(each)).map(each => [each, query.get(each)!]))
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
    `String($${name}) === ${JSON.stringify(otherwise)} ? query.delete(${JSON.stringify(name)}) : query.set(${JSON.stringify(name)}, $${name})`)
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

/**
 * Marks an item of a region, a row, with its key: an event whose region says that key paints it again alone, and the
 * rest stays as it is. `<Row {...item(contact.id)}>`. Its key: letters, digits, hyphens and underscores, as an id's.
 */
export function item(key: string): { [ITEM]: string } {
  if (!ITEM_KEY.test(key)) {
    throw new Error(`The item ${JSON.stringify(key)}: an item's key holds only letters, digits, hyphens and underscores, as an id`)
  }
  return { [ITEM]: key }
}

/**
 * What a region asked for one item alone answers, from what it painted: that item instead of the one the page has, or
 * at the top of its others if the page has it not; and if it painted none, as the item is no longer one it shows,
 * the one the page has taken away.
 */
export function itemEvents(name: string, key: string, painted: string, present: boolean, patch: (html: string, options: { selector: string, mode: 'outer' | 'prepend' | 'remove' }) => string): string[] {
  const inside = insideOf(painted, name).trim()
  const selector = `#${name} > [${ITEM}="${key}"]`
  if (inside === '') {
    return present ? [patch('', { selector, mode: 'remove' })] : []
  }
  return [present ? patch(inside, { selector, mode: 'outer' }) : patch(inside, { selector: `#${name}`, mode: 'prepend' })]
}
