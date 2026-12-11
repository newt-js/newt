import type { Html }      from '@newt-js/html'
// --------------------------------------------------------
import type { PageProps } from '../page/page'

/** What a layout is given: what a page is, and the page it frames, already painted inside any deeper layout. */
export type LayoutProps = PageProps & { children: Promise<Html> }

/** A layout: the frame of every page in its folder and under it. */
export type Layout = (props: LayoutProps) => Html | Promise<Html>

/** The layout a `layout.tsx` gives as its default export. */
export function layout(frame: Layout): Layout {
  return frame
}
