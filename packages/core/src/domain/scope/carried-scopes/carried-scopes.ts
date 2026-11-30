import type { Json }  from '../../events/event/json'
import type { Scope } from '../scope'

/** The scopes of the application, by their name: a flow takes their values with it. */
export const carriedScopes = new Map<string, Scope<Json>>()
