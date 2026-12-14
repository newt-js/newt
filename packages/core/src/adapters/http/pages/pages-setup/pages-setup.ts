import { urlComponent }        from '@newt-js/html'
// --------------------------------------------------------
import type { BoundedContext } from '../../../../application/context/bounded-context/bounded-context'
import type { RouteAt }        from '../../../../application/http/router/route-options'
import type { LivePages }      from '../live/live'

/** What `pagesAt` knows of the router it made: where it is, its pages open now, its context, and the names it took. */
export type PagesSetup = {
  /** Its prefix: the site's app path, '' for the root. */
  prefix: string
  live: LivePages
  context: BoundedContext | undefined
  /** The names of its regions and actions, each by what gives it: one name, one of them, in a context. */
  names: Map<string, string>
}

const setups = new WeakMap<object, PagesSetup>()

/** That `pagesAt` made this router, so pages, regions and actions are registered on it. */
export function setUpPages(router: object, setup: PagesSetup): void {
  setups.set(router, setup)
}

/** What `pagesAt` knows of the router something is registered on: it throws on one it did not make. */
export function setupAt({ router, method, path }: RouteAt, what: string): PagesSetup {
  const setup = setups.get(router)
  if (!setup) {
    throw new Error(`${what} is registered at ${method} ${path || '/'} on a router pagesAt did not make: register it on the pages' router, the one pagesAt gives`)
  }
  return setup
}

/** That a region or an action takes its name in its context: two with one name stop it. */
export function takeName(setup: PagesSetup, name: string, what: string): void {
  const other = setup.names.get(name)
  if (other) {
    throw new Error(`${other} and ${what} are both named ${name}: a name is one region's or one action's, in its context`)
  }
  setup.names.set(name, what)
}

/**
 * A path as it is registered, `:params` in it, with their values: escaped as a URL's, and `'`, `(`, `)`, `!`, `*` and `~`
 * too, so no value ends the string of an expression it is in. One it is not given stops it, naming it.
 */
export function filled(path: string, params: Record<string, string>, what: string): string {
  return path.replace(/:(\w+)/g, (_, name: string) => {
    const value = params[name]
    if (value === undefined) {
      throw new Error(`${what} is at ${path}, but no ${name} was given: pass it in params, as { params: { ${name} } }`)
    }
    return urlComponent(value)
  })
}
