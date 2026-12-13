/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type BadgeProps = Passthrough & {
  variant?: 'primary' | 'secondary' | 'outline' | 'destructive'
  children?: Child
}

/** A short label beside something: its kind, its state. */
export function Badge({ variant = 'secondary', children, ...rest }: BadgeProps) {
  return <span class="badge" data-variant={variant === 'primary' ? undefined : variant} {...passthroughOf(rest)}>{children}</span>
}
