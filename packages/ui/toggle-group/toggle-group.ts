import { NgTemplateOutlet }          from '@angular/common'
import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import type { TemplateRef }          from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { booleanAttribute }          from '@angular/core'
import { computed }                  from '@angular/core'
import { forwardRef }                from '@angular/core'
import { input }                     from '@angular/core'
import { linkedSignal }              from '@angular/core'
import { output }                    from '@angular/core'
import type { ControlValueAccessor } from '@angular/forms'
import { NG_VALUE_ACCESSOR }         from '@angular/forms'
import { mergeClasses }              from '@newt-js/ui/core'
import type { UiToggleSize }         from '@newt-js/ui/toggle'
import type { UiToggleVariant }      from '@newt-js/ui/toggle'
import { toggleVariants }            from '@newt-js/ui/toggle'
import type { IconName }             from '@ng-icons/core'
import { NgIcon }                    from '@ng-icons/core'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { toggleGroupItemVariants }   from './toggle-group.variants'
import { toggleGroupVariants }       from './toggle-group.variants'

export interface UiToggleGroupItem {
  value: string
  label?: string
  icon?: IconName
  template?: TemplateRef<void>
  disabled?: boolean
  ariaLabel?: string
}

type OnTouchedType = () => void
type OnChangeType = (value: string | string[]) => void

@Component({
  selector: 'ui-toggle-group',
  imports: [NgIcon, NgTemplateOutlet],
  template: `
    <div
      role="group"
      data-slot="toggle-group"
      [class]="classes()"
      [attr.data-variant]="variant()"
      [attr.data-size]="size()"
      [attr.data-orientation]="orientation()"
      [attr.data-horizontal]="orientation() === 'horizontal' || null"
      [attr.data-vertical]="orientation() === 'vertical' || null"
      [attr.data-spacing]="spacing()"
      [style.--gap]="spacing()"
    >
      @for (item of items(); track item.value) {
        <button
          type="button"
          data-slot="toggle-group-item"
          [attr.data-variant]="variant()"
          [attr.data-size]="size()"
          [attr.data-spacing]="spacing()"
          [attr.aria-pressed]="isItemPressed(item.value)"
          [attr.data-state]="isItemPressed(item.value) ? 'on' : 'off'"
          [attr.aria-label]="item.ariaLabel"
          [class]="itemClasses()"
          [disabled]="isDisabled() || item.disabled"
          (click)="toggleItem(item)"
        >
          @if (item.template) {
            <ng-container [ngTemplateOutlet]="item.template" />
          } @else {
            @if (item.icon) {
              <ng-icon [name]="item.icon" />
            }
            @if (item.label) {
              <span>{{ item.label }}</span>
            } @else if (!item.icon) {
              <span>{{ item.value }}</span>
            }
          }
        </button>
      }
    </div>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiToggleGroup),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'uiToggleGroup',
})
export class UiToggleGroup implements ControlValueAccessor {
  readonly class = input<ClassValue>('')
  readonly defaultValue = input<string | string[]>()
  readonly disabled = input(false, { transform: booleanAttribute })
  /** Several items pressed at once instead of one at most. */
  readonly multiple = input(false, { transform: booleanAttribute })
  readonly itemClass = input<ClassValue>('')
  readonly items = input<UiToggleGroupItem[]>([])
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal')
  readonly size = input<UiToggleSize>('default')
  /** Gap between items in spacing units; `0` joins them into one bar. */
  readonly spacing = input(2)
  readonly variant = input<UiToggleVariant>('default')
  readonly value = input<string | string[]>()

  readonly valueChange = output<string | string[]>()

  protected readonly isDisabled = linkedSignal(() => this.disabled())
  // Reset whenever value changes, so a new controlled value wins over earlier clicks or writeValue calls
  private readonly internalValue = linkedSignal<string | string[] | undefined, string | string[] | undefined>({
    source: this.value,
    computation: () => undefined,
  })

  protected readonly classes = computed(() => mergeClasses(toggleGroupVariants(), this.class()))

  protected readonly itemClasses = computed(() =>
    mergeClasses(
      toggleGroupItemVariants(),
      toggleVariants({
        variant: this.variant(),
        size: this.size(),
      }),
      this.itemClass(),
    ),
  )

  protected readonly currentValue = computed(() => {
    const internal = this.internalValue()
    const input = this.value()
    const defaultVal = this.defaultValue()

    if (internal !== undefined) {
      return internal
    }
    if (input !== undefined) {
      return input
    }
    if (defaultVal !== undefined) {
      return defaultVal
    }

    return this.multiple() ? [] : ''
  })

  protected isItemPressed(itemValue: string): boolean {
    const current = this.currentValue()
    if (this.multiple()) {
      return Array.isArray(current) && current.includes(itemValue)
    }
    return current === itemValue
  }

  private onTouched: OnTouchedType = () => {}
  private onChangeFn: OnChangeType = () => {}

  toggleItem(item: UiToggleGroupItem) {
    if (this.isDisabled() || item.disabled) {
      return
    }

    const currentValue = this.currentValue()
    let newValue: string | string[]

    if (this.multiple()) {
      const currentArray = Array.isArray(currentValue) ? currentValue : []
      if (currentArray.includes(item.value)) {
        newValue = currentArray.filter(v => v !== item.value)
      } else {
        newValue = [...currentArray, item.value]
      }
    } else {
      newValue = currentValue === item.value ? '' : item.value
    }

    this.internalValue.set(newValue)
    this.valueChange.emit(newValue)
    this.onChangeFn(newValue)
    this.onTouched()
  }

  writeValue(value: string | string[]): void {
    if (value !== undefined) {
      this.internalValue.set(value)
    }
  }

  registerOnChange(fn: OnChangeType): void {
    this.onChangeFn = fn
  }

  registerOnTouched(fn: OnTouchedType): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled)
  }
}
