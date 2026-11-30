/** The name of a flow on the method that runs it, as `@Flow()` leaves it. */
export const FLOW_NAME = Symbol('newt.flow')

/** The name a method runs as a flow under, if it is one. */
export function flowNameOf(method: object): string | undefined {
  return (method as { [FLOW_NAME]?: string })[FLOW_NAME]
}
