import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { booleanAttribute }          from '@angular/core'
import { computed }                  from '@angular/core'
import { forwardRef }                from '@angular/core'
import { input }                     from '@angular/core'
import { output }                    from '@angular/core'
import { signal }                    from '@angular/core'
import type { ControlValueAccessor } from '@angular/forms'
import { NG_VALUE_ACCESSOR }         from '@angular/forms'
import { NgIcon }                    from '@ng-icons/core'
import { provideIcons }              from '@ng-icons/core'
import { lucideCheck }               from '@ng-icons/lucide'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { UiId }                      from '../../core'
import { mergeClasses }              from '../../utils/merge-classes'
import { noopFn }                    from '../../utils/noop'
import { checkboxLabelVariants }     from './checkbox.variants'
import { checkboxVariants }          from './checkbox.variants'

type OnTouchedType = () => void
type OnChangeType = (value: boolean) => void

@Component({
  selector: 'ui-checkbox, [ui-checkbox]',
  imports: [NgIcon, UiId],
  template: `
    <span class="relative flex" uiId="checkbox" #z="uiId">
      <input
        #input
        type="checkbox"
        name="checkbox"
        [id]="inputId() || z.id()"
        [class]="classes()"
        [checked]="checked()"
        [disabled]="isDisabled()"
        [attr.data-state]="checked() ? 'checked' : 'unchecked'"
        [attr.data-checked]="checked() ? '' : null"
        [attr.aria-invalid]="invalid() ? 'true' : null"
        (blur)="onCheckboxBlur()"
        (click)="onCheckboxChange()"
      />
      <ng-icon
        name="lucideCheck"
        class="text-primary-foreground pointer-events-none absolute top-1/2 left-1/2 flex -translate-1/2 items-center justify-center transition-opacity"
        [class]="checked() ? 'opacity-100' : 'opacity-0'"
      />
    </span>
    <label [class]="labelClasses()" [for]="inputId() || z.id()">
      <ng-content />
    </label>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiCheckbox),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideCheck })],
  host: {
    'data-slot': 'checkbox',
    '[class]': "(isDisabled() ? 'cursor-not-allowed' : 'cursor-pointer') + ' peer flex items-center gap-2'",
    '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
    '[attr.aria-invalid]': 'invalid() ? "true" : null',
    '[attr.data-checked]': "checked() ? '' : null",
    '[attr.data-state]': "checked() ? 'checked' : 'unchecked'",
  },
  exportAs: 'uiCheckbox',
})
export class UiCheckbox implements ControlValueAccessor {
  readonly checkChange = output<boolean>()

  readonly class = input<ClassValue>('')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly invalid = input(false, { transform: booleanAttribute })
  readonly inputId = input<string>('')

  private onChange: OnChangeType = noopFn
  private onTouched: OnTouchedType = noopFn

  protected readonly classes = computed(() => mergeClasses(checkboxVariants(), this.class()))

  readonly disabledByForm = signal(false)
  protected readonly labelClasses = computed(() => mergeClasses(checkboxLabelVariants()))
  protected readonly isDisabled = computed(() => this.disabled() || this.disabledByForm())
  readonly checked = signal(false)

  writeValue(val: boolean): void {
    this.checked.set(val)
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled)
  }

  registerOnChange(fn: OnChangeType): void {
    this.onChange = fn
  }

  registerOnTouched(fn: OnTouchedType): void {
    this.onTouched = fn
  }

  onCheckboxBlur(): void {
    this.onTouched()
  }

  onCheckboxChange(): void {
    if (this.isDisabled()) {
      return
    }

    this.checked.update(v => !v)
    this.onChange(this.checked())
    this.checkChange.emit(this.checked())
  }
}
