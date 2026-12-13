import type { Json } from '../events/event/event-record'

/**
 * A step of a flow: it runs once, as a use case, and what it gives is kept. Run again, as when its flow resumes, it
 * gives back what it gave. Each step of a flow has a name of its own.
 */
export type Step = <T extends Json | void>(name: string, fn: () => Promise<T>) => Promise<T>

export type FlowRun = (step: Step, input: Json) => Promise<void>

/** A flow to run once a save commits: its name, what it is given, the key of those that wait for each other, and the scopes it was asked in. */
export type FlowCall = {
  readonly flow: string
  readonly input: Json
  readonly key: string | null
  readonly scopes: Readonly<Record<string, Json>>
}

/** Where a context keeps its flows, and runs them. */
export interface Flows {
  register(name: string, run: FlowRun): void
  /** The guards a save takes to defer them: one for each key. */
  guardsOf(calls: readonly FlowCall[]): string[]
  /** Keeps them in the transaction of a save. */
  defer(calls: readonly FlowCall[]): Promise<void>
  /** Forgets those ended before then. */
  purge(before: string): Promise<void>
}
