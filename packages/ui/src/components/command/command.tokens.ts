import type { Signal }          from '@angular/core'
import type { WritableSignal }  from '@angular/core'
// --------------------------------------------------------
import type { UiCommandOption } from './command-option'

/**
 * What a command's children may ask of it. They inject this, not `UiCommand`, which queries them back: the cycle
 * would leave one class undefined when the modules load. `UiCommand` provides itself for it.
 */

export abstract class UiCommandRef {
  /** The current query, empty when nothing has been typed. */
  abstract readonly searchTerm: WritableSignal<string>
  /** The options still visible for the current query, in document order. */
  abstract readonly filteredOptions: Signal<readonly UiCommandOption[]>

  abstract registerOption(option: UiCommandOption): void
  abstract unregisterOption(option: UiCommandOption): void

  /** Applies a new query. */
  abstract onSearch(searchTerm: string): void
  /** Handles the arrow / enter / escape keys the input forwards. */
  abstract onKeyDown(event: KeyboardEvent): void

  /** Moves the active highlight, by index into {@link filteredOptions}. */
  abstract setActiveByIndex(index: number): void
  /** Commits a choice and emits it to the consumer. */
  abstract selectOption(option: UiCommandOption): void
}
