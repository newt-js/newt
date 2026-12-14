/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type CardProps = Passthrough & {
  title?: Child
  /** A line below its title. */
  description?: Child
  /** What is done with it, at the end of its header: a button. */
  actions?: Child
  /** What goes at its foot. */
  footer?: Child
  children?: Child
}

/** A card: a part of a page with its title, what it holds, and what is done with it. */
export function Card({ title, description, actions, footer, children, ...rest }: CardProps) {
  const header = title !== undefined || description !== undefined || actions !== undefined
  return (
    <div class="card" {...passthroughOf(rest)}>
      {header && (
        <header>
          {title !== undefined && <h2>{title}</h2>}
          {description !== undefined && <p>{description}</p>}
          {actions !== undefined && <div class="card-action">{actions}</div>}
        </header>
      )}
      <section>{children}</section>
      {footer !== undefined && <footer>{footer}</footer>}
    </div>
  )
}
