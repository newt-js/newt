import type { FlowCall } from './flow-call'
import type { FlowRun }  from './flow-run'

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
