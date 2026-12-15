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
import { UiId }                      from '@newt-js/ui/core'
import { mergeClasses }              from '@newt-js/ui/core'
import { noopFn }                    from '@newt-js/ui/core'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import type { UiSwitchSize }         from './switch.variants'
import { switchVariants }            from './switch.variants'

type OnTouchedType = () => void
type OnChangeType = (value: boolean) => void

@Component({
  selector: 'ui-switch',
  imports: [UiId],
  template: `
    <span class="flex items-center" uiId="switch" #z="uiId" [attr.data-checked]="isChecked() ? '' : null">
      <button
        [id]="inputId() || z.id()"
        type="button"
        role="switch"
        [attr.data-state]="status()"
        [attr.aria-checked]="isChecked()"
        [attr.aria-invalid]="invalid() ? 'true' : null"
        [class]="classes()"
        [disabled]="isDisabled()"
        (click)="onSwitchChange()"
        (blur)="onSwitchBlur()"
      >
        <span
          [attr.data-size]="size()"
          [attr.data-state]="status()"
          class="cn-switch-thumb pointer-events-none"
        ></span>
      </button>

      <label
        class="cn-switch-label ms-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-70 has-[>.sr-only:only-child]:ms-0"
        [for]="inputId() || z.id()"
      >
        <ng-content><span class="sr-only">toggle switch</span></ng-content>
      </label>
    </span>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiSwitch),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'peer',
    'data-slot': 'switch',
  },
  exportAs: 'uiSwitch',
})
export class UiSwitch implements ControlValueAccessor {
  readonly class = input<ClassValue>('')
  readonly checked = input(false, { transform: booleanAttribute })
  readonly checkedChange = output<boolean>()
  readonly inputId = input<string>('')
  readonly size = input<UiSwitchSize>('default')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly invalid = input(false, { transform: booleanAttribute })

  private onChange: OnChangeType = noopFn
  private onTouched: OnTouchedType = noopFn

  /** Follows `checked`; a form writes here, so its writes emit nothing. */
  protected readonly isChecked = linkedSignal(() => this.checked())
  protected readonly status = computed(() => (this.isChecked() ? 'checked' : 'unchecked'))
  protected readonly classes = computed(() => mergeClasses(switchVariants({ size: this.size() }), this.class()))

  private readonly disabledByForm = signal(false)
  protected readonly isDisabled = computed(() => this.disabled() || this.disabledByForm())

  writeValue(val: boolean): void {
    this.isChecked.set(val)
  }

  registerOnChange(fn: OnChangeType): void {
    this.onChange = fn
  }

  registerOnTouched(fn: OnTouchedType): void {
    this.onTouched = fn
  }

  onSwitchChange(): void {
    if (this.isDisabled()) {
      return
    }

    const checked = !this.isChecked()
    this.isChecked.set(checked)
    this.checkedChange.emit(checked)
    this.onChange(checked)
  }

  onSwitchBlur(): void {
    this.onTouched()
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled)
  }
}
