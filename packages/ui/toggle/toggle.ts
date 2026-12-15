import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { booleanAttribute }          from '@angular/core'
import { computed }                  from '@angular/core'
import { forwardRef }                from '@angular/core'
import { input }                     from '@angular/core'
import { linkedSignal }              from '@angular/core'
import { output }                    from '@angular/core'
import { signal }                    from '@angular/core'
import type { ControlValueAccessor } from '@angular/forms'
import { NG_VALUE_ACCESSOR }         from '@angular/forms'
import { mergeClasses }              from '@newt-js/ui/core'
import { noopFn }                    from '@newt-js/ui/core'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import type { UiToggleSize }         from './toggle.variants'
import type { UiToggleVariant }      from './toggle.variants'
import { toggleVariants }            from './toggle.variants'

type OnTouchedType = () => void
type OnChangeType = (value: boolean) => void

@Component({
  selector: 'ui-toggle',
  template: `
    <button
      type="button"
      data-slot="toggle"
      [attr.aria-label]="ariaLabel()"
      [attr.aria-pressed]="isOn()"
      [attr.data-state]="state()"
      [class]="classes()"
      [disabled]="isDisabled()"
      (click)="toggle()"
      (blur)="onTouched()"
    >
      <ng-content />
    </button>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiToggle),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'uiToggle',
})
export class UiToggle implements ControlValueAccessor {
  readonly value = input(false)
  readonly valueChange = output<boolean>()
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly variant = input<UiToggleVariant>('default')
  readonly size = input<UiToggleSize>('default')
  readonly ariaLabel = input.required<string>()
  readonly class = input<ClassValue>('')

  /** Follows `value`; a form writes here, so its writes emit nothing. */
  protected readonly isOn = linkedSignal(() => this.value())
  protected readonly state = computed(() => (this.isOn() ? 'on' : 'off'))

  private readonly disabledByForm = signal(false)
  protected readonly isDisabled = computed(() => this.disabled() || this.disabledByForm())

  protected readonly classes = computed(() =>
    mergeClasses(toggleVariants({ size: this.size(), variant: this.variant() }), this.class()),
  )

  protected onTouched: OnTouchedType = noopFn
  private onChangeFn: OnChangeType = noopFn

  toggle() {
    if (this.isDisabled()) {
      return
    }

    const on = !this.isOn()
    this.isOn.set(on)
    this.valueChange.emit(on)
    this.onChangeFn(on)
  }

  writeValue(val: boolean): void {
    this.isOn.set(val)
  }

  registerOnChange(fn: OnChangeType): void {
    this.onChangeFn = fn
  }

  registerOnTouched(fn: OnTouchedType): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled)
  }
}
