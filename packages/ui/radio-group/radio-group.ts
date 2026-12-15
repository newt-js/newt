import { Directionality }            from '@angular/cdk/bidi'
import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ElementRef }                from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { booleanAttribute }          from '@angular/core'
import { computed }                  from '@angular/core'
import { forwardRef }                from '@angular/core'
import { inject }                    from '@angular/core'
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
import { radioGroupVariants }        from './radio-group.variants'
import { radioVariants }             from './radio-group.variants'

type OnTouchedType = () => void
type OnChangeType = (value: unknown) => void

@Component({
  selector: 'ui-radio-group, [ui-radio-group]',
  template: '<ng-content />',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiRadioGroup),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'radiogroup',
    'data-slot': 'radio-group',
    '[attr.aria-disabled]': 'isDisabled() ? "true" : null',
    '[class]': 'classes()',
    '(keydown)': 'onKeydown($event)',
    '(focusout)': 'onFocusOut($event)',
  },
  exportAs: 'uiRadioGroup',
})
export class UiRadioGroup implements ControlValueAccessor {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly directionality = inject(Directionality, { optional: true })

  readonly class = input<ClassValue>('')
  readonly value = input<unknown>(null)
  readonly valueChange = output<unknown>()

  /** Follows `value`; a form writes here, so its writes emit nothing. */
  private readonly current = linkedSignal(() => this.value())
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly name = input<string>('')

  protected readonly disabledByForm = signal(false)
  protected readonly classes = computed(() => mergeClasses(radioGroupVariants(), this.class()))
  readonly isDisabled = computed(() => this.disabled() || this.disabledByForm())

  private onChange: OnChangeType = noopFn
  private onTouched: OnTouchedType = noopFn

  /**
   * Arrow keys move the selection. Down/Up always move to the next/previous radio; Right/Left follow the reading
   * direction, so in RTL ArrowLeft goes to the next radio and ArrowRight to the previous one.
   */
  protected onKeydown(event: KeyboardEvent): void {
    const rtl = this.directionality?.value === 'rtl'
    let step = 0
    switch (event.key) {
      case 'ArrowDown':
        step = 1
        break
      case 'ArrowUp':
        step = -1
        break
      case 'ArrowRight':
        step = rtl ? -1 : 1
        break
      case 'ArrowLeft':
        step = rtl ? 1 : -1
        break
      default:
        return
    }

    const radios = Array.from(
      this.elementRef.nativeElement.querySelectorAll<HTMLButtonElement>('button[role="radio"]'),
    ).filter(radio => !radio.disabled)
    const current = radios.indexOf(event.target as HTMLButtonElement)
    if (current === -1 || radios.length === 0) {
      return
    }

    event.preventDefault()
    const target = radios[(current + step + radios.length) % radios.length]
    target.focus()
    target.click()
  }

  select(value: unknown): void {
    if (this.isDisabled()) {
      return
    }
    this.current.set(value)
    this.valueChange.emit(value)
    this.onChange(value)
  }

  /** Touched once focus leaves the group, not while arrow keys move it between radios. */
  protected onFocusOut(event: FocusEvent): void {
    if (!this.elementRef.nativeElement.contains(event.relatedTarget as Node | null)) {
      this.onTouched()
    }
  }

  isSelected(value: unknown): boolean {
    return this.current() === value
  }

  writeValue(val: unknown): void {
    this.current.set(val)
  }

  registerOnChange(fn: OnChangeType): void {
    this.onChange = fn
  }

  registerOnTouched(fn: OnTouchedType): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabledByForm.set(isDisabled)
  }
}

@Component({
  selector: 'ui-radio, [ui-radio]',
  imports: [UiId],
  template: `
    <button
      [id]="inputId() || z.id()"
      type="button"
      role="radio"
      [attr.data-state]="checked() ? 'checked' : 'unchecked'"
      [attr.data-checked]="checked() ? '' : null"
      [attr.aria-checked]="checked()"
      [attr.aria-invalid]="invalid() ? 'true' : null"
      [class]="classes()"
      [disabled]="isDisabled()"
      (click)="onSelect()"
      uiId="radio"
      #z="uiId"
    >
      @if (checked()) {
        <span data-slot="radio-group-indicator" class="cn-radio-group-indicator">
          <span class="cn-radio-group-indicator-dot"></span>
        </span>
      }
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'peer',
    'data-slot': 'radio-group-item',
  },
  exportAs: 'uiRadio',
})
export class UiRadio {
  private readonly group = inject(UiRadioGroup, { optional: true })

  readonly class = input<ClassValue>('')
  readonly value = input<unknown>(null)
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly invalid = input(false, { transform: booleanAttribute })
  readonly inputId = input<string>('')

  protected readonly checked = computed(() => this.group!.isSelected(this.value()))
  protected readonly isDisabled = computed(() => this.disabled() || this.group!.isDisabled())
  protected readonly classes = computed(() => mergeClasses(radioVariants(), this.class()))

  constructor() {
    if (!this.group) {
      throw new Error('<ui-radio> must be used inside a <ui-radio-group>.')
    }
  }

  onSelect(): void {
    if (this.isDisabled()) {
      return
    }
    this.group!.select(this.value())
  }
}
