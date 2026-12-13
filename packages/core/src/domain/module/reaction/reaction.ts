import type { HandlerQueue } from '../../events/event-bus'
import type { EventMeta }    from '../../events/event/event-record'

export type Reaction<UseCase, TPayload, TSeen extends TPayload> =
  UseCase extends (...values: infer Args) => unknown
    ? [] extends Args
      ? [args?: (payload: TSeen, meta: EventMeta) => Args, options?: ReactionOptions<TPayload, TSeen>]
      : [args: (payload: TSeen, meta: EventMeta) => Args, options?: ReactionOptions<TPayload, TSeen>]
    : never

export type ReactionOptions<TPayload, TSeen extends TPayload> = {
  queue?: HandlerQueue
  attempts?: number
  when?: ((payload: TPayload) => payload is TSeen) | ((payload: TPayload) => boolean)
}
