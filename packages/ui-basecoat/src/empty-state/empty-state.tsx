/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type EmptyStateProps = Passthrough & {
  /** What is not there: Todavía no hay contactos. */
  title: Child
  /** What to do about it, under it. */
  description?: Child
  /** Its button: what makes the first one. */
  action?: Child
}

/** What a list says when it has nothing: a drawing, what is not there and, if it can be made, its button. */
export function EmptyState({ title, description, action, ...rest }: EmptyStateProps) {
  return (
    <div class="ui-empty-state" {...passthroughOf(rest)}>
      <svg class="ui-empty-state-drawing" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
        <rect x="8" y="10" width="32" height="28" rx="4" />
        <path d="M8 18h32M16 26h16M16 31h10" />
      </svg>
      <p class="ui-empty-state-title">{title}</p>
      {description && <p class="ui-empty-state-description">{description}</p>}
      {action}
    </div>
  )
}
