import { CommandError } from '../command'

/** A route of a page's: `/` and lowercase words, never ending in /; `/` alone is the page's own path. */
const ROUTE = /^(\/|(\/[a-z0-9-]+)+)$/

/** The route of a page's region or action, under its page's path: the one given, `/` its page's own, or `/<name>`. */
export function pagePiece(given: string | undefined, name: string): string {
  const route = given ?? `/${name}`
  if (!ROUTE.test(route)) throw new CommandError(`'${route}' cannot be a route of a page's: / and lowercase words, as /rows, or / for its page's own path, never ending in /`)
  return route === '/' ? '' : route
}
