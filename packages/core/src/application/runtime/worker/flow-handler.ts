/** What runs the flow of a job, and what is told when it gives up on it. */
export type FlowHandler = {
  run(id: string, signal: AbortSignal): Promise<void>
  fail(id: string): Promise<void>
}
