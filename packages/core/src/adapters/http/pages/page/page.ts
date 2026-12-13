import type { Html }        from '@newt-js/html'
// --------------------------------------------------------
import type { HttpRequest } from '../../../../application/http/request'
import type { Actor }       from '../../../../domain/actor/actor'

/**
 * What a page, its layouts and its guards are given: the request, the values of its folders in brackets, who asks, and
 * the modules of their context.
 */
export type PageProps<Modules = PageModules> = {
  request: HttpRequest
  params: Record<string, string>
  /** Who is signed in, if the pages were given how to know it; null for nobody. */
  actor: Actor | null
  /** Where the pages' stylesheet is, for a layout's <link rel="stylesheet">: null without styles. */
  stylesheet: string | null
  /** Where newt serves Datastar, pinned, for a layout's <Head />: under the pages' prefix, at a path with its version. */
  datastar: string
  /**
   * Where the page's live stream is, for a layout's <Head />, which opens it as the page loads: newt sends what
   * changes by it. Null in what is not a page, as a region or an action.
   */
  live: string | null
  /** Every module of the context `pagesAt` is given, by name: its use cases run as who asks. None without a context. */
  modules: Modules
}

/** The modules of a page's context, untyped: a page names the ones it reads, as `page<{ contact: Contact_Module }>`. */
export type PageModules = Readonly<Record<string, unknown>>

/** What a page paints: HTML, the JSX of `@newt-js/html`, or a Response of its own, such as a redirect. */
export type Painted = Html | Response | Promise<Html | Response>

/** A page, as a `page.tsx` gives it. */
export type Page<Modules = PageModules> = (props: PageProps<Modules>) => Painted

/** The page a `page.tsx` gives as its default export: `page<{ contact: Contact_Module }>(…)` types the modules it reads. */
export function page<Modules = PageModules>(paint: Page<Modules>): Page<Modules> {
  return paint
}
