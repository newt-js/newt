import type { Html }        from '@newt-js/html'
import { z }                from 'zod'
// --------------------------------------------------------
import { REPAINT }          from '../datastar-events/datastar-events'
import { currentPage }      from '../page-scope/page-scope'
import type { PageModules } from '../page/page'
import type { PageProps }   from '../page/page'

/** What a region's render is given beside its signals: the modules of its context, who asks, and the request. */
export type RegionProps<Modules = PageModules> = Pick<PageProps<Modules>, 'modules' | 'actor' | 'request'>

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
   */
  on?: string[]
  /** What it paints: one element, to which newt gives the region's name as its id. */
  render: (signals: z.output<S>, props: RegionProps<Modules>) => Html | Promise<Html>
}

/** A region as newt keeps it: its name, its schema and its render. */
export type RegionDefinition = {
  name: string
  signals: Signals
  on: string[]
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
export function region<S extends Signals = z.ZodObject<{}>, Modules = PageModules>(name: string, { signals, on = [], render }: RegionOptions<S, Modules>): Region<S> {
  if (!NAME.test(name)) {
    throw new Error(`The region ${name}: a region's name is its id, in lower case with hyphens, as contact-rows`)
  }
  const definition: RegionDefinition = {
    name,
    signals: signals ?? z.object({}),
    on,
    render: render as RegionDefinition['render'],
  }
  const component = async (given: Partial<z.input<S>>) => {
    const page = currentPage()
    if (!page) {
      throw new Error(`The region ${name} is painted outside a page: a region is painted by a page, or by its endpoint`)
    }
    const { children: _, ...values } = given as Record<string, unknown>
    return paintRegion(definition, values, page)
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
 * events also listens, on its window, for newt to say so: then it asks its endpoint for itself.
 */
export async function paintRegion(definition: RegionDefinition, given: unknown, { modules, actor, request }: RegionProps): Promise<Html> {
  const { name, signals, on, render } = definition
  const painted = (await render(signals.parse(given), { modules, actor, request })).toString().trimStart()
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
  const listening = on.length > 0 && endpoint !== undefined
    ? ` data-on:${REPAINT}__window="evt.detail.includes('${name}') &amp;&amp; @get('${endpoint}')"`
    : ''
  return new Html(`<${opening[1]} id="${name}"${listening}${opening[2]}>${painted.slice(opening[0].length)}`)
}

/** Where each region is painted again, as pagesAt serves it: under its pages' prefix. */
const endpoints = new WeakMap<RegionDefinition, string>()

/** That pagesAt paints this region again at this path. */
export function servedAt(definition: RegionDefinition, path: string): void {
  endpoints.set(definition, path)
}

export type RefreshOptions = {
  /**
   * Adds what it paints now below what is there, instead of painting it again: the next page of its rows, for a list
   * that grows as one scrolls. Its element is kept; only what is inside it is added.
   */
  append?: boolean
}

/** The query that asks a region's endpoint to append. */
export const APPEND = 'append'

/**
 * What has Datastar paint a region again, for a `data-on:…` of the page: `@get` of its endpoint, which sends the page's
 * signals and puts the element it answers where the region's id is. `on('input', refresh(ContactRows))`.
 */
export function refresh(region: Region, { append = false }: RefreshOptions = {}): string {
  const { name } = definitionOf(region)
  const path = endpoints.get(definitionOf(region))
  if (path === undefined) {
    throw new Error(`The region ${name} has no endpoint: it is painted again only when a *.region.tsx in the pages' folder exports it`)
  }
  return `@get('${path}${append ? `?${APPEND}` : ''}')`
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
