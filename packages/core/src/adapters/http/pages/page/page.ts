import type { Html }        from '@newt-js/html'
// --------------------------------------------------------
import type { Actor }       from '../../../../domain/actor/actor'
import type { HttpRequest } from '../../request/http-request'

/** What a page, its layouts and its guards are given: the request, the values of its folders in brackets, and who asks. */
export type PageProps = {
  request: HttpRequest
  params: Record<string, string>
  /** Who is signed in, if the pages were given how to know it; null for nobody. */
  actor: Actor | null
  /** Where the pages' stylesheet is, for a layout's <link rel="stylesheet">: null without styles. */
  stylesheet: string | null
}

/** What a page paints: HTML, the JSX of `@newt-js/html`, or a Response of its own, such as a redirect. */
export type Painted = Html | Response | Promise<Html | Response>

/** A page, as a `page.tsx` gives it. */
export type Page = (props: PageProps) => Painted

/** The page a `page.tsx` gives as its default export. */
export function page(paint: Page): Page {
  return paint
}
