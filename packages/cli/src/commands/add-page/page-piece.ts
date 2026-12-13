import { CommandError } from '../command'

/** A route of a page's: `/` and lowercase words, never ending in /. */
const ROUTE = /^(\/[a-z0-9-]+)+$/

/** The route of a page's region or action, under its page's path: the one given, or `/<name>`. */
export function pagePiece(given: string | undefined, name: string): string {
  const route = given ?? `/${name}`
  if (!ROUTE.test(route)) throw new CommandError(`'${route}' cannot be a route of a page's: / and lowercase words, as /rows, never ending in /`)
  return route
}
