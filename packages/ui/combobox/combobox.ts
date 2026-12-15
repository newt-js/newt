import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { ElementRef }                 from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { contentChild }               from '@angular/core'
import { effect }                     from '@angular/core'
import { forwardRef }                 from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { linkedSignal }               from '@angular/core'
import { model }                      from '@angular/core'
import { numberAttribute }            from '@angular/core'
import { output }                     from '@angular/core'
import { signal }                     from '@angular/core'
import { untracked }                  from '@angular/core'
import type { ControlValueAccessor }  from '@angular/forms'
import { NG_VALUE_ACCESSOR }          from '@angular/forms'
import { mergeClasses }               from '@newt-js/ui/core'
import { noopFn }                     from '@newt-js/ui/core'
import { NgIcon }                     from '@ng-icons/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { UiComboboxContent }          from './combobox-content'
import { UiComboboxEmpty }            from './combobox-content'
import { UiComboboxList }             from './combobox-content'
import { UiComboboxGroup }            from './combobox-group'
import { UiComboboxLabel }            from './combobox-group'
import { UiComboboxInput }            from './combobox-input'
import { UiComboboxItem }             from './combobox-item'
import type { UiComboboxAlign }       from './combobox.types'
import type { UiComboboxAnchorKind }  from './combobox.types'
import type { UiComboboxFilter }      from './combobox.types'
import type { UiComboboxItemRef }     from './combobox.types'
import type { UiComboboxOption }      from './combobox.types'
import type { UiComboboxOptionGroup } from './combobox.types'
import { UiComboboxRoot }             from './combobox.types'
import type { UiComboboxSide }        from './combobox.types'
import type { UiComboboxWidth }       from './combobox.variants'
import { comboboxValueVariants }      from './combobox.variants'
import { comboboxVariants }           from './combobox.variants'
// --------------------------------------------------------
export type { UiComboboxOption }      from './combobox.types'
export type { UiComboboxOptionGroup } from './combobox.types'

type OnChangeType = (value: string | string[] | null) => void
type OnTouchedType = () => void

let nextComboboxId = 0

/** A list when `multiple`, a single value or null otherwise, whatever the binding or the form gave. */
function normalizeComboboxValue(value: string | string[] | null, multiple: boolean): string | string[] | null {
  if (multiple) {
    return Array.isArray(value) ? value : value ? [value] : []
  }

  return Array.isArray(value) ? (value[0] ?? null) : value
}

@Component({
  selector: 'ui-combobox, [ui-combobox]',
  imports: [
    NgIcon,
    UiComboboxContent,
    UiComboboxEmpty,
    UiComboboxGroup,
    UiComboboxInput,
    UiComboboxItem,
    UiComboboxLabel,
    UiComboboxList,
  ],
  template: `
    <ng-content />

    @if (!projectedContent()) {
      <ui-combobox-input />

      <ui-combobox-content>
        <ui-combobox-empty>{{ emptyText() }}</ui-combobox-empty>

        <ui-combobox-list>
          @for (group of groups(); track group.label ?? $index) {
            <ui-combobox-group>
              @if (group.label) {
                <ui-combobox-label>{{ group.label }}</ui-combobox-label>
              }
              @for (option of group.options; track option.value) {
                <ui-combobox-item [value]="option.value" [label]="option.label" [disabled]="option.disabled ?? false">
                  @if (option.icon; as icon) {
                    <ng-icon [name]="icon" />
                  }
                  {{ option.label }}
                </ui-combobox-item>
              }
            </ui-combobox-group>
          } @empty {
            @for (option of options(); track option.value) {
              <ui-combobox-item [value]="option.value" [label]="option.label" [disabled]="option.disabled ?? false">
                @if (option.icon; as icon) {
                  <ng-icon [name]="icon" />
                }
                {{ option.label }}
              </ui-combobox-item>
            }
          }
        </ui-combobox-list>
      </ui-combobox-content>
    }
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiCombobox),
      multi: true,
    },
    {
      provide: UiComboboxRoot,
      useExisting: forwardRef(() => UiCombobox),
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'combobox',
    '[attr.data-auto-highlight]': 'autoHighlight() ? "" : null',
    '[attr.data-disabled]': 'isDisabled() ? "" : null',
    '[attr.data-invalid]': 'invalid() ? "" : null',
    '[attr.data-multiple]': 'multiple() ? "" : null',
    '[attr.data-state]': 'open() ? "open" : "closed"',
    '[class]': 'classes()',
    '(keydown)': 'handleKeydown($event)',
  },
  exportAs: 'uiCombobox',
})
export class UiCombobox implements ControlValueAccessor, UiComboboxRoot {
  private readonly elementRef = inject(ElementRef<HTMLElement>)

  readonly class = input<ClassValue>('')
  readonly width = input<UiComboboxWidth>('default')
  readonly placeholder = input<string>('Select...')
  readonly searchPlaceholder = input<string>('Search...')
  readonly emptyText = input<string>('No results found.')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly searchable = input(true, { transform: booleanAttribute })
  readonly options = input<UiComboboxOption[]>([])
  readonly groups = input<UiComboboxOptionGroup[]>([])
  readonly ariaLabel = input<string>('')
  readonly ariaDescribedBy = input<string>('')

  readonly value = input<string | string[] | null>(null)
  readonly valueChange = output<string | string[] | null>()
  /** Follows `value`, a list when `multiple`; a form writes here, so its writes emit nothing. */
  private readonly current = linkedSignal(() => normalizeComboboxValue(this.value(), this.multiple()))
  readonly open = model(false)
  readonly multiple = input(false, { transform: booleanAttribute })
  readonly filter = input<UiComboboxFilter>('contains')
  readonly filterFn = input<((label: string, query: string) => boolean) | null>(null)
  readonly side = input<UiComboboxSide>('bottom')
  readonly align = input<UiComboboxAlign>('start')
  readonly sideOffset = input(6, { transform: numberAttribute })
  readonly alignOffset = input(0, { transform: numberAttribute })
  readonly autoHighlight = input(false, { transform: booleanAttribute })
  readonly invalid = input(false, { transform: booleanAttribute })

  readonly selected = output<UiComboboxOption>()
  readonly queryChange = output<string>()

  readonly inputId = `ui-combobox-input-${nextComboboxId}`
  readonly listboxId = `ui-combobox-listbox-${nextComboboxId++}`

  protected readonly projectedContent = contentChild(UiComboboxContent)

  private readonly disabledByForm = signal(false)
  readonly isDisabled = computed(() => this.disabled() || this.disabledByForm())
  readonly query = signal('')

  private readonly items = signal<readonly UiComboboxItemRef[]>([])
  private readonly highlightedIndex = signal(-1)
  private readonly inputElement = signal<HTMLInputElement | null>(null)
  private readonly inputAnchor = signal<HTMLElement | null>(null)
  private readonly chipsAnchor = signal<HTMLElement | null>(null)
  private readonly triggerAnchor = signal<HTMLElement | null>(null)
  private ignoreFocusOpen = false

  readonly hasChips = computed(() => this.chipsAnchor() !== null)
  readonly anchorElement = computed<HTMLElement | null>(
    () => this.chipsAnchor() ?? this.inputAnchor() ?? this.triggerAnchor() ?? this.elementRef.nativeElement,
  )

  readonly selectedValues = computed<readonly string[]>(() => {
    const value = this.current()
    if (value === null || value === undefined) {
      return []
    }
    return Array.isArray(value) ? value : [value]
  })

  readonly hasValue = computed(() => this.selectedValues().length > 0)

  readonly visibleItems = computed<readonly UiComboboxItemRef[]>(() =>
    this.items().filter(item => this.matchesQuery(item.displayLabel())),
  )

  readonly highlightedItem = computed<UiComboboxItemRef | null>(() => {
    const index = this.highlightedIndex()
    return index < 0 ? null : (this.visibleItems()[index] ?? null)
  })

  readonly selectedLabel = computed(() =>
    this.selectedValues()
      .map(value => this.labelOf(value))
      .join(', '),
  )

  protected readonly classes = computed(() => mergeClasses(comboboxVariants({ width: this.width() }), this.class()))

  private onChange: OnChangeType = noopFn
  private onTouched: OnTouchedType = noopFn

  constructor() {
    effect(() => {
      if (this.isDisabled() && this.open()) {
        untracked(() => this.closePanel())
      }
    })
  }

  matchesQuery(label: string): boolean {
    const rawQuery = this.query()
    const query = rawQuery.trim()

    if (!query || !this.searchable()) {
      return true
    }

    const filterFn = this.filterFn()
    if (filterFn) {
      return filterFn(label, rawQuery)
    }

    const mode = this.filter()
    if (mode === 'none') {
      return true
    }

    const haystack = label.toLowerCase()
    const needle = query.toLowerCase()

    return mode === 'startsWith' ? haystack.startsWith(needle) : haystack.includes(needle)
  }

  isSelected(value: string): boolean {
    return this.selectedValues().includes(value)
  }

  labelOf(value: string): string {
    const option = this.findOption(value)
    if (option) {
      return option.label
    }

    const item = this.items().find(candidate => candidate.value() === value)
    return item?.displayLabel() ?? value
  }

  registerItem(item: UiComboboxItemRef): void {
    this.items.update(items => [...items, item])
  }

  unregisterItem(item: UiComboboxItemRef): void {
    this.items.update(items => items.filter(candidate => candidate !== item))
  }

  registerInput(element: HTMLInputElement | null): void {
    if (!element && this.inputElement()) {
      return
    }
    this.inputElement.set(element)
  }

  registerAnchor(element: HTMLElement, kind: UiComboboxAnchorKind): void {
    if (kind === 'chips') {
      this.chipsAnchor.set(element)
      return
    }

    if (kind === 'trigger') {
      this.triggerAnchor.set(element)
      return
    }

    this.inputAnchor.set(element)
  }

  openPanel(): void {
    if (this.ignoreFocusOpen || this.isDisabled() || this.open()) {
      return
    }

    this.query.set('')
    this.open.set(true)
    this.highlightedIndex.set(this.visibleItems().findIndex(item => this.isSelected(item.value())))
  }

  closePanel(): void {
    if (!this.open()) {
      return
    }

    // In popup mode the input is destroyed with the overlay, so the focus goes back to the trigger.
    const restoreTriggerFocus = this.popupOwnsInput()

    this.open.set(false)
    this.highlightedIndex.set(-1)
    this.query.set('')

    if (restoreTriggerFocus) {
      this.inputElement.set(null)
      this.triggerAnchor()?.focus()
    }
  }

  setQuery(query: string): void {
    this.query.set(query)

    if (this.autoHighlight()) {
      this.highlightEdge('first')
    } else {
      this.highlightedIndex.set(-1)
    }

    this.queryChange.emit(query)
  }

  highlightItem(item: UiComboboxItemRef | null): void {
    if (!item) {
      this.highlightedIndex.set(-1)
      return
    }

    this.highlightedIndex.set(this.visibleItems().indexOf(item))
    item.element.scrollIntoView?.({ block: 'nearest' })
  }

  selectItem(item: UiComboboxItemRef): void {
    if (this.isDisabled() || item.disabled()) {
      return
    }

    const value = item.value()

    if (this.multiple()) {
      const current = this.selectedValues()
      const isAdding = !current.includes(value)
      this.commit(isAdding ? [...current, value] : current.filter(candidate => candidate !== value))
      this.setQuery('')
      if (isAdding) {
        this.emitSelected(value, item)
      }
      this.highlightItem(item)
      this.focusInput()
      return
    }

    const nextValue = this.isSelected(value) ? null : value
    this.commit(nextValue)
    if (nextValue !== null) {
      this.emitSelected(value, item)
    }
    this.closePanel()
    this.focusInput()
  }

  clear(): void {
    if (this.isDisabled()) {
      return
    }

    this.commit(this.multiple() ? [] : null)
    this.query.set('')
  }

  removeValue(value: string): void {
    if (this.isDisabled()) {
      return
    }

    if (this.multiple()) {
      this.commit(this.selectedValues().filter(candidate => candidate !== value))
      return
    }

    if (this.isSelected(value)) {
      this.commit(null)
    }
  }

  removeLastValue(): void {
    const values = this.selectedValues()
    const last = values.at(-1)
    if (last !== undefined) {
      this.removeValue(last)
    }
  }

  focusInput(): void {
    const element = this.inputElement()
    if (!element) {
      return
    }

    this.ignoreFocusOpen = true
    element.focus()
    this.ignoreFocusOpen = false
  }

  /** True when the registered input is rendered inside the overlay instead of next to the root. */
  private popupOwnsInput(): boolean {
    const element = this.inputElement()
    return !!element && !!this.triggerAnchor() && !this.elementRef.nativeElement.contains(element)
  }

  markAsTouched(): void {
    this.onTouched()
  }

  /** Public: keys typed in the overlay never bubble to the root's host, so `ui-combobox-content` forwards them. */

  handleKeydown(event: KeyboardEvent): void {
    if (this.isDisabled()) {
      return
    }

    // A standalone trigger already toggles through its native click, which Enter and Space fire.
    if ((event.key === 'Enter' || event.key === ' ') && event.target === this.triggerAnchor()) {
      return
    }

    if (this.open()) {
      this.onKeydownWhileOpen(event)
      return
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        this.openPanel()
        this.highlightEdge('first')
        break
      case 'ArrowUp':
        event.preventDefault()
        this.openPanel()
        this.highlightEdge('last')
        break
      case 'Enter':
        event.preventDefault()
        this.openPanel()
        break
      case 'Escape':
        if (this.hasValue()) {
          event.preventDefault()
          this.clear()
        }
        break
    }
  }

  private onKeydownWhileOpen(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        this.moveHighlight(1)
        break
      case 'ArrowUp':
        event.preventDefault()
        this.moveHighlight(-1)
        break
      case 'Home':
        event.preventDefault()
        this.highlightEdge('first')
        break
      case 'End':
        event.preventDefault()
        this.highlightEdge('last')
        break
      case 'Enter': {
        event.preventDefault()
        const item = this.highlightedItem()
        if (item) {
          this.selectItem(item)
        }
        break
      }
      case 'Escape':
        event.preventDefault()
        this.closePanel()
        this.focusInput()
        break
      case 'Tab':
        this.closePanel()
        break
    }
  }

  private moveHighlight(direction: 1 | -1): void {
    const items = this.selectableItems()
    if (items.length === 0) {
      return
    }

    const current = this.highlightedItem()
    const currentIndex = current ? items.indexOf(current) : -1
    let nextIndex = currentIndex + direction

    if (nextIndex < 0) {
      nextIndex = items.length - 1
    } else if (nextIndex >= items.length) {
      nextIndex = 0
    }

    this.highlightItem(items[nextIndex])
  }

  private highlightEdge(edge: 'first' | 'last'): void {
    const items = this.selectableItems()
    if (items.length === 0) {
      return
    }

    this.highlightItem(edge === 'first' ? items[0] : items[items.length - 1])
  }

  private selectableItems(): UiComboboxItemRef[] {
    return this.visibleItems().filter(item => !item.disabled())
  }

  private commit(value: string | string[] | null): void {
    this.current.set(value)
    this.valueChange.emit(value)
    this.onChange(value)
  }

  private emitSelected(value: string, item: UiComboboxItemRef): void {
    this.selected.emit(this.findOption(value) ?? { value, label: item.displayLabel(), disabled: item.disabled() })
  }

  private findOption(value: string): UiComboboxOption | undefined {
    for (const group of this.groups()) {
      const found = group.options.find(option => option.value === value)
      if (found) {
        return found
      }
    }

    return this.options().find(option => option.value === value)
  }

  writeValue(value: string | string[] | null): void {
    this.current.set(normalizeComboboxValue(value ?? null, this.multiple()))
  }

  registerOnChange(fn: OnChangeType): void {
    this.onChange = fn
  }

  registerOnTouched(fn: OnTouchedType): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled)
    if (isDisabled) {
      this.closePanel()
    }
  }
}

@Component({
  selector: 'ui-combobox-value, [ui-combobox-value]',
  template: '{{ text() }}',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'combobox-value',
    '[attr.data-placeholder]': 'root.hasValue() ? null : ""',
    '[class]': 'classes()',
  },
  exportAs: 'uiComboboxValue',
})
export class UiComboboxValue {
  protected readonly root = inject(UiComboboxRoot)

  readonly class = input<ClassValue>('')
  readonly placeholder = input<string>('')

  protected readonly text = computed(() => this.root.selectedLabel() || this.placeholder() || this.root.placeholder())
  protected readonly classes = computed(() => mergeClasses(comboboxValueVariants(), this.class()))
}
