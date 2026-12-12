import { z }                     from 'zod'
// --------------------------------------------------------
import type { Clock }            from '../../../../domain/clock/clock'
import type { DomainEventClass } from '../../../../domain/events/event/domain-event-class'
import type { EventRecord }      from '../../../../domain/events/event/event-record'
import type { ScheduleTick }     from '../schedule-tick'

export function tickOf(name: string, clock: Clock): DomainEventClass<ScheduleTick, ScheduleTick> {
  return class implements EventRecord<ScheduleTick> {
    static readonly eventName = name
    static readonly schema = z.object({ dueAt: z.string() })
    readonly name = name
    readonly occurredAt = clock.now().toISOString()
    constructor(readonly payload: ScheduleTick) {}
  }
}
