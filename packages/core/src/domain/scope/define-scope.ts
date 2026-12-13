import type { Json }    from '../events/event/event-record'
import { runtimeScope } from './runtime-scope/runtime-scope'
import type { Scope }   from './scope'

/** The scopes of the application, by their name: a flow takes their values with it. */
export const carriedScopes = new Map<string, Scope<Json>>()

/** One of the application, as the workspace it works in: a flow deferred in it runs in it too, so it is kept by its name. */
export function defineScope<T extends Json>(name: string): Scope<T> {
  if (carriedScopes.has(name)) {
    throw new Error(`A scope named '${name}' is defined already: the flows keep a scope by its name, so it is one of a kind`)
  }
  const scope = runtimeScope<T>(name)
  carriedScopes.set(name, scope as unknown as Scope<Json>)
  return scope
}

/** The value of each scope of the application entered here, by its name. */
export function captureScopes(): Record<string, Json> {
  const values: Record<string, Json> = {}
  for (const [name, scope] of carriedScopes) {
    const value = scope.get()
    if (value !== undefined) {
      values[name] = value
    }
  }
  return values
}
