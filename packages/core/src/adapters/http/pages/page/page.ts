import type { HttpRequest } from '../../request/http-request'

/** What a page is painted with: the request, and the values of its folders in brackets. */
export type PageProps = {
  request: HttpRequest
  params: Record<string, string>
}

/** A page: what it paints, HTML (the JSX of `@newt-js/html`) or a Response of its own, such as a redirect. */
export type Page = (props: PageProps) => unknown

/** The page a `page.tsx` gives as its default export. */
export function page(paint: Page): Page {
  return paint
}
