import type { FlowCall } from '../flow/flow-call'

export type SaveHooks = {
  before?: () => void | Promise<void>
  /** Flows of its module to run once it commits, kept in its transaction: each one apart from the others. */
  defer?: readonly FlowCall[] | undefined
} & (
  | { after?: undefined, guard?: string[] | undefined }
  | { after: () => void | Promise<void>, guard: string[] }
)
