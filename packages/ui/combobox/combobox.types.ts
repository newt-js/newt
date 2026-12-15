import type { Signal }   from '@angular/core'
import type { IconName } from '@ng-icons/core'

export interface UiComboboxOption {
  value: string
  label: string
  disabled?: boolean
  icon?: IconName
}

export interface UiComboboxOptionGroup {
  label?: string
  options: UiComboboxOption[]
}

export type UiComboboxFilter = 'contains' | 'startsWith' | 'none'
export type UiComboboxSide = 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end'
/** The side the panel really sits on, once `inline-*` has been resolved against the direction. */
export type UiComboboxPhysicalSide = 'top' | 'bottom' | 'left' | 'right'
export type UiComboboxAlign = 'start' | 'center' | 'end'
export type UiComboboxAnchorKind = 'input' | 'chips' | 'trigger'

/** What every `ui-combobox-item` exposes to the root, so the root need not import the item. */
export interface UiComboboxItemRef {
  readonly id: string
  readonly element: HTMLElement
  readonly value: Signal<string>
  readonly disabled: Signal<boolean>
  readonly displayLabel: Signal<string>
}

/**
 * The root as its parts inject it; `UiCombobox` provides itself for it. Importing `combobox.ts` instead would be
 * circular: the root imports the parts to render its shorthand mode.
 */

export abstract class UiComboboxRoot {
  abstract readonly inputId: string
  abstract readonly listboxId: string

  abstract readonly ariaDescribedBy: Signal<string>
  abstract readonly ariaLabel: Signal<string>
  abstract readonly emptyText: Signal<string>
  abstract readonly placeholder: Signal<string>
  abstract readonly searchPlaceholder: Signal<string>
  abstract readonly searchable: Signal<boolean>
  abstract readonly align: Signal<UiComboboxAlign>
  abstract readonly alignOffset: Signal<number>
  abstract readonly autoHighlight: Signal<boolean>
  abstract readonly invalid: Signal<boolean>
  abstract readonly multiple: Signal<boolean>
  abstract readonly side: Signal<UiComboboxSide>
  abstract readonly sideOffset: Signal<number>

  abstract readonly anchorElement: Signal<HTMLElement | null>
  abstract readonly isDisabled: Signal<boolean>
  abstract readonly hasChips: Signal<boolean>
  abstract readonly hasValue: Signal<boolean>
  abstract readonly highlightedItem: Signal<UiComboboxItemRef | null>
  abstract readonly open: Signal<boolean>
  abstract readonly query: Signal<string>
  abstract readonly selectedLabel: Signal<string>
  abstract readonly selectedValues: Signal<readonly string[]>
  abstract readonly visibleItems: Signal<readonly UiComboboxItemRef[]>

  abstract clear(): void
  abstract closePanel(): void
  abstract focusInput(): void
  abstract handleKeydown(event: KeyboardEvent): void
  abstract highlightItem(item: UiComboboxItemRef | null): void
  abstract isSelected(value: string): boolean
  abstract labelOf(value: string): string
  abstract markAsTouched(): void
  abstract matchesQuery(label: string): boolean
  abstract openPanel(): void
  abstract registerAnchor(element: HTMLElement, kind: UiComboboxAnchorKind): void
  abstract registerInput(element: HTMLInputElement | null): void
  abstract registerItem(item: UiComboboxItemRef): void
  abstract removeLastValue(): void
  abstract removeValue(value: string): void
  abstract selectItem(item: UiComboboxItemRef): void
  abstract setQuery(query: string): void
  abstract unregisterItem(item: UiComboboxItemRef): void
}
