import type { Json } from '../events/event/json'

/** A flow to run once a save commits: its name, what it is given, the key of those that wait for each other, and the scopes it was asked in. */
export type FlowCall = {
  readonly flow: string
  readonly input: Json
  readonly key: string | null
  readonly scopes: Readonly<Record<string, Json>>
}
