import type { Json } from '../../../domain/events/event/json'

/** A run of a flow: waiting, at work, or ended, with what each of its steps gave. */
export type FlowRow = {
  id: string
  version: number
  name: string
  key: string | null
  state: 'pending' | 'running' | 'done' | 'failed'
  input: Json
  scopes: Record<string, Json>
  steps: Record<string, { value?: Json }>
  createdAt: string
  updatedAt: string
}
