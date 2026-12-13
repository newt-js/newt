/**
 * What any component of the kit takes beside its own props, and puts on its outer element: Datastar's attributes
 * (`data-on:click`, `data-show`…) and ARIA's. Never a class nor a style: how it looks is the kit's.
 */
export type Passthrough = {
  [attribute: `data-${string}`]: unknown
  [attribute: `aria-${string}`]: unknown
}

/** The Datastar and ARIA attributes among a component's props: those it passes on, as they are. */
export function passthroughOf(props: Record<string, unknown>): Passthrough {
  return Object.fromEntries(Object.entries(props).filter(([name]) => name.startsWith('data-') || name.startsWith('aria-'))) as Passthrough
}
