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
  /** Anything else the head needs, after what it always has. */
  children?: Child
}

/**
 * A page's head: its charset, its viewport, its title, its stylesheet and Datastar, served by newt itself.
 * Written with `jsx` and not as a .tsx, so whoever imports `@newt-js/html` needs no JSX of their own.
 */
export function Head({ title, stylesheet, datastar, children }: HeadProps): Promise<Html> {
  return jsx('head', {
    children: [
      jsx('meta', { charset: 'utf-8' }),
      jsx('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }),
      jsx('title', { children: title }),
      stylesheet ? jsx('link', { rel: 'stylesheet', href: stylesheet }) : null,
      jsx('script', { type: 'module', src: datastar }),
      children,
    ],
  })
}
