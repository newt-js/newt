import { Head }       from '../head/head'
import type { Html }  from '../html/html'
import { jsx }        from '../jsx-runtime'
import type { Child } from '../render/child'

export type DocumentProps = {
  /** The page's language, for the browser and for screen readers: `es`. */
  lang: string
  /** The page's title, in the browser's tab. */
  title: string
  /** Where the pages' stylesheet is, as a layout is told it. */
  stylesheet?: string | null
  /** Where newt serves Datastar, as a layout is told it. */
  datastar: string
  /** Where the page's live stream is, as a layout is told it. */
  live?: string | null
  /** The page. */
  children?: Child
}

/**
 * A whole page: its `<html>`, its head and its body, so that a layout writes no HTML of its own.
 * `<Document lang="es" title="Contablio" {...props}>{children}</Document>`.
 */
export function Document({ lang, title, stylesheet, datastar, live, children }: DocumentProps): Promise<Html> {
  return jsx('html', {
    lang,
    children: [
      jsx(Head, { title, stylesheet, datastar, live }),
      jsx('body', { children }),
    ],
  })
}
