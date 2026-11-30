import type { Json } from '../events/event/json'
import type { Step } from './step'

export type FlowRun = (step: Step, input: Json) => Promise<void>
