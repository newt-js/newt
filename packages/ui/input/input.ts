import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ElementRef }                from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { computed }                  from '@angular/core'
import { effect }                    from '@angular/core'
import { forwardRef }                from '@angular/core'
import { inject }                    from '@angular/core'
import { input }                     from '@angular/core'
import { linkedSignal }              from '@angular/core'
import { output }                    from '@angular/core'
import type { ControlValueAccessor } from '@angular/forms'
import { NG_VALUE_ACCESSOR }         from '@angular/forms'
import { mergeClasses }              from '@newt-js/ui/core'
import { noopFn }                    from '@newt-js/ui/core'
import { UiInputGroup }              from '@newt-js/ui/input-group'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { inputGroupInputVariants }   from './input.variants'
import { inputVariants }             from './input.variants'

type OnTouchedType = () => void
type UiInputElement = HTMLInputElement | HTMLTextAreaElement
type UiInputValue = string | number | null | undefined
type OnChangeType = (value: UiInputValue) => void

@Component({
  selector: 'input[ui-input]',
  template: '',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiInput),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[attr.data-slot]': 'parentGroup ? "input-group-control" : "input"',
    '[class]': 'classes()',
    '(input)': 'updateValue($event.target)',
    '(blur)': 'onBlur()',
  },
  exportAs: 'uiInput',
})
export class UiInput implements ControlValueAccessor {
  readonly parentGroup = inject(UiInputGroup, { optional: true })
  private readonly elementRef = inject(ElementRef<HTMLInputElement>)

  private onTouchedFn: OnTouchedType = noopFn
  private onChangeFn: OnChangeType = noopFn

  readonly class = input<ClassValue>('')
  readonly value = input<UiInputValue>(null)
  readonly valueChange = output<UiInputValue>()

  /** Follows `value`; a form writes here, so its writes emit nothing. */
  protected readonly current = linkedSignal(() => this.value())

  protected readonly classes = computed(() =>
    mergeClasses(inputVariants(), this.parentGroup ? inputGroupInputVariants() : '', this.class()),
  )

  constructor() {
    effect(() => {
      this.writeNativeValue(this.current())
      const value = this.current()
      if (value !== undefined && value !== null) {
        this.elementRef.nativeElement.value = value
      }
    })
  }

  disable(b: boolean): void {
    this.elementRef.nativeElement.disabled = b
  }

  protected updateValue(target: EventTarget | null): void {
    const el = target as UiInputElement | null
    const value = this.readNativeValue(el)
    this.current.set(value)
    this.valueChange.emit(value)
    this.onChangeFn(value)
  }

  protected onBlur(): void {
    this.onTouchedFn()
  }

  registerOnChange(fn: OnChangeType): void {
    this.onChangeFn = fn
  }

  registerOnTouched(fn: OnTouchedType): void {
    this.onTouchedFn = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.elementRef.nativeElement.disabled = isDisabled
  }

  writeValue(value?: string): void {
    this.current.set(value ?? '')
  }

  private isNumericInput(element: UiInputElement): element is HTMLInputElement {
    return element.tagName.toLowerCase() === 'input' && ['number', 'range'].includes(element.type)
  }

  private readNativeValue(element: UiInputElement | null): UiInputValue {
    if (!element) {
      return ''
    }

    if (this.isNumericInput(element)) {
      const currentValue = this.current()

      if (typeof currentValue === 'number' || currentValue === null) {
        if (element.value === '') {
          return null
        }

        const numericValue = element.valueAsNumber
        return Number.isNaN(numericValue) ? null : numericValue
      }
    }

    return element.value
  }

  private writeNativeValue(value: UiInputValue): void {
    const element = this.elementRef.nativeElement

    if (this.isNumericInput(element) && typeof value === 'number') {
      element.value = Number.isNaN(value) ? '' : String(value)
      return
    }

    element.value = String(value ?? '')
  }
}
