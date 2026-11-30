import type { Json } from '../events/event/json'

/**
 * A step of a flow: it runs once, as a use case, and what it gives is kept. Run again, as when its flow resumes, it
 * gives back what it gave. Each step of a flow has a name of its own.
 */
export type Step = <T extends Json | void>(name: string, fn: () => Promise<T>) => Promise<T>
