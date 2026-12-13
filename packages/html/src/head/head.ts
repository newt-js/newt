import { urlLiteral } from '../datastar/url'
import type { Html }  from '../html/html'
import { jsx }        from '../jsx-runtime'
import type { Child } from '../render/child'

export type HeadProps = {
  /** The page's title, in the browser's tab. */
  title: string
  /** Where the pages' stylesheet is, as a layout is told it: none, without styles. */
  stylesheet?: string | null
  /** Where newt serves Datastar, as a layout is told it. */
  datastar: string
  /** Where the page's live stream is, as a layout is told it: opened as the page loads, so newt can send what changes. */
  live?: string | null
  /** Anything else the head needs, after what it always has. */
  children?: Child
}

/**
 * A page's head: its charset, its viewport, its title, its stylesheet and Datastar, served by newt itself; and, with
 * `live`, what opens the page's live stream as it loads: a `<meta>` Datastar reads, as it reads the whole document.
 * Written with `jsx` and not as a .tsx, so whoever imports `@newt-js/html` needs no JSX of their own.
 */
export function Head({ title, stylesheet, datastar, live, children }: HeadProps): Promise<Html> {
  return jsx('head', {
    children: [
      jsx('meta', { charset: 'utf-8' }),
      jsx('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }),
      jsx('title', { children: title }),
      stylesheet ? jsx('link', { rel: 'stylesheet', href: stylesheet }) : null,
      jsx('script', { type: 'module', src: datastar }),
      // Open while the page is hidden too: Datastar closes a hidden tab's stream, and what changed meanwhile never came.
      live ? jsx('meta', { 'name': 'newt-live', 'data-init': `@get(${urlLiteral(live)}, { openWhenHidden: true })` }) : null,
      children,
    ],
  })
}
