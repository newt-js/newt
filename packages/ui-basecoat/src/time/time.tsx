/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type TimeProps = Passthrough & {
  /** When, as an ISO date: what a machine reads. */
  at: string
  /** The day and the hour as one says them in full, shown as one hovers it: 3 de marzo de 2026, 10:42. */
  title?: string
  /** What it says: hace 3 días. */
  children?: Child
}

/** A moment, as a person reads it, with the date a machine reads: hace 3 días. In muted text. */
export function Time({ at, title, children, ...rest }: TimeProps) {
  return <time class="ui-text" data-tone="muted" data-size="sm" datetime={at} title={title} {...passthroughOf(rest)}>{children}</time>
}
