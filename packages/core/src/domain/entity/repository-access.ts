import type { EventRecord } from '../events/event/event-record'
import type { SavedState }  from './saved-state'

export type RepositoryAccess<Fields> = {
  assertSavable(): void
  markPersisted(): void
  savedState(): SavedState
  restoreSaved(state: SavedState): void
  storedFields(): Fields
  takeEvents(): EventRecord[]
}
