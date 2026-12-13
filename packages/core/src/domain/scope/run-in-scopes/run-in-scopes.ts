import type { Json }     from '../../events/event/event-record'
import { carriedScopes } from '../define-scope'

/** Runs in the scopes captured: one no longer defined is left out. */
export function runInScopes<R>(values: Readonly<Record<string, Json>>, fn: () => R): R {
  return Object.entries(values).reduceRight<() => R>((inner, [name, value]) => {
    const scope = carriedScopes.get(name)
    return scope ? () => scope.run(value, inner) : inner
  }, fn)()
}
