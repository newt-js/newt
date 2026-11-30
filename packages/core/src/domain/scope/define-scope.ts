import type { Json }     from '../events/event/json'
import { carriedScopes } from './carried-scopes/carried-scopes'
import { runtimeScope }  from './runtime-scope/runtime-scope'
import type { Scope }    from './scope'

/** One of the application, as the workspace it works in: a flow deferred in it runs in it too, so it is kept by its name. */
export function defineScope<T extends Json>(name: string): Scope<T> {
  if (carriedScopes.has(name)) {
    throw new Error(`A scope named '${name}' is defined already: the flows keep a scope by its name, so it is one of a kind`)
  }
  const scope = runtimeScope<T>(name)
  carriedScopes.set(name, scope as unknown as Scope<Json>)
  return scope
}
