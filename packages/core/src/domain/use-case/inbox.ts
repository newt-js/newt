import { runtimeScope } from '../scope/runtime-scope/runtime-scope'

export type ReactionRun = { event: string, queue: string, received: boolean }

export interface Inbox {
  /** Whether the reaction's event is in the inbox already: read outside any transaction, before its use case runs. */
  has(reaction: ReactionRun): Promise<boolean>
  /** Puts the reaction's event in the inbox, in the transaction it runs in: false if it was there already. */
  receive(reaction: ReactionRun): Promise<boolean>
  purge(before: string): Promise<void>
}

export const reactionScope = runtimeScope<ReactionRun>('reaction')

export class AlreadyReceived extends Error {
  constructor(readonly event: string, readonly queue: string) {
    super(`${queue} reacted to the event ${event} already: its inbox keeps it, so it does not run twice`)
    this.name = 'AlreadyReceived'
  }
}
