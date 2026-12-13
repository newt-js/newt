/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type LinkProps = Passthrough & {
  /** Where it goes: a page's path, from `href()` of its pages.gen.ts. */
  href: string
  /** `quiet` for one that reads as text until hovered, as a name in a row; `back` for the way back, muted, with ←. */
  variant?: 'quiet' | 'back'
  children?: Child
}

/** A link to another page: a name in a row, or the way back to its list. */
export function Link({ href, variant, children, ...rest }: LinkProps) {
  return <a class="ui-link" href={href} data-variant={variant} {...passthroughOf(rest)}>{variant === 'back' ? '← ' : ''}{children}</a>
}
