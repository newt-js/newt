/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
import { jsx }              from '@newt-js/html/jsx-runtime'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type HeadingProps = Passthrough & {
  /** Its place among the page's headings: 1 for the page's, 2 for a part's. */
  level?: 1 | 2 | 3
  id?: string
  children?: Child
}

/** A heading: the title of a page or of one of its parts. */
export function Heading({ level = 2, id, children, ...rest }: HeadingProps) {
  return jsx(`h${level}`, { 'class': 'ui-heading', 'data-level': level, id, ...passthroughOf(rest), children })
}

export type TextProps = Passthrough & {
  /** `muted` for what is said aside: a description, a date. */
  tone?: 'default' | 'muted' | 'destructive'
  size?: 'sm' | 'md'
  /** `strong` for what stands out in a line. */
  weight?: 'regular' | 'strong'
  /** A paragraph of its own, or a piece of a line. */
  inline?: boolean
  children?: Child
}

/** Text: a paragraph, or with `inline`, a piece of a line. */
export function Text({ tone, size, weight, inline = false, children, ...rest }: TextProps) {
  return jsx(inline ? 'span' : 'p', { 'class': 'ui-text', 'data-tone': tone, 'data-size': size, 'data-weight': weight, ...passthroughOf(rest), children })
}

/** What only a screen reader reads: the name of a column of buttons, say. */
export function VisuallyHidden({ children }: { children?: Child }) {
  return <span class="ui-visually-hidden">{children}</span>
}
