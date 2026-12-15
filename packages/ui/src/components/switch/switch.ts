import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { booleanAttribute }          from '@angular/core'
import { computed }                  from '@angular/core'
import { forwardRef }                from '@angular/core'
import { input }                     from '@angular/core'
import { model }                     from '@angular/core'
import { signal }                    from '@angular/core'
import type { ControlValueAccessor } from '@angular/forms'
import { NG_VALUE_ACCESSOR }         from '@angular/forms'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { UiId }                      from '../../core'
import { mergeClasses }              from '../../utils/merge-classes'
import { noopFn }                    from '../../utils/noop'
import type { UiSwitchSize }         from './switch.variants'
import { switchVariants }            from './switch.variants'

type OnTouchedType = () => void
type OnChangeType = (value: boolean) => void

@Component({
  selector: 'ui-switch',
  imports: [UiId],
  template: `
    <span class="flex items-center" uiId="switch" #z="uiId" [attr.data-checked]="checked() ? '' : null">
      <button
        [id]="inputId() || z.id()"
        type="button"
        role="switch"
        [attr.data-state]="status()"
        [attr.aria-checked]="checked()"
        [attr.aria-invalid]="invalid() ? 'true' : null"
        [class]="classes()"
        [disabled]="disabled() || formDisabled()"
        (click)="onSwitchChange()"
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
  readonly checked = model<boolean>(false)
  readonly inputId = input<string>('')
  readonly size = input<UiSwitchSize>('default')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly invalid = input(false, { transform: booleanAttribute })

  private onChange: OnChangeType = noopFn
  private onTouched: OnTouchedType = noopFn

  protected readonly status = computed(() => (this.checked() ? 'checked' : 'unchecked'))
  protected readonly classes = computed(() => mergeClasses(switchVariants({ size: this.size() }), this.class()))

  protected readonly formDisabled = signal(false)

  writeValue(val: boolean): void {
    this.checked.set(val)
  }

  registerOnChange(fn: OnChangeType): void {
    this.onChange = fn
  }

  registerOnTouched(fn: OnTouchedType): void {
    this.onTouched = fn
  }

  onSwitchChange(): void {
    if (this.disabled() || this.formDisabled()) {
      return
    }

    this.checked.update(checked => !checked)
    this.onTouched()
    this.onChange(this.checked())
  }

  setDisabledState(isDisabled: boolean): void {
    this.formDisabled.set(isDisabled)
  }
}
