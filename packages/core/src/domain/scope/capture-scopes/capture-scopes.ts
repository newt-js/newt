import type { Json }     from '../../events/event/json'
import { carriedScopes } from '../carried-scopes/carried-scopes'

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
