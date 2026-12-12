import type { HandlerQueue } from '../../events/subscription/subscription'

export type ReactionOptions<TPayload, TSeen extends TPayload> = {
  queue?: HandlerQueue
  attempts?: number
  when?: ((payload: TPayload) => payload is TSeen) | ((payload: TPayload) => boolean)
}
