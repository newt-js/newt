import type { WritableSignal } from '@angular/core'

let uid = 0

/** Unique id for the title/description a sheet points its ARIA attributes at. */
export function nextSheetId(suffix: string): string {
  return `ui-sheet-${++uid}-${suffix}`
}

/**
 * Contract shared by the declarative `ui-sheet` and the container the service opens,
 * so projected content (`ui-sheet-title`, `[ui-sheet-close]`, …) works the same in both.
 */
export abstract class UiSheetHost {
  abstract readonly titleId: WritableSignal<string | null>
  abstract readonly descriptionId: WritableSignal<string | null>

  /** Asks the sheet to close. */
  abstract requestClose(): void
}
