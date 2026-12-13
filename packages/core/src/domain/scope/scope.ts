import { AsyncLocalStorage } from 'node:async_hooks'
// --------------------------------------------------------
import type { Json }         from '../events/event/event-record'

export type Scope<T> = {
  run<R>(value: T, fn: () => R): R
  get(): T | undefined
}

/** One of newt's own, which says how the code runs now: no flow carries it. */
export function runtimeScope<T>(_name: string): Scope<T> {
  const storage = new AsyncLocalStorage<T>()
  return {
    run: (value, fn) => storage.run(value, fn),
    get: () => storage.getStore(),
  }
}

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

/** Runs in the scopes captured: one no longer defined is left out. */
export function runInScopes<R>(values: Readonly<Record<string, Json>>, fn: () => R): R {
  return Object.entries(values).reduceRight<() => R>((inner, [name, value]) => {
    const scope = carriedScopes.get(name)
    return scope ? () => scope.run(value, inner) : inner
  }, fn)()
}
