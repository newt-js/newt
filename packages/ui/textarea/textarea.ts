import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { ElementRef }                 from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { computed }                   from '@angular/core'
import { effect }                     from '@angular/core'
import { forwardRef }                 from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { linkedSignal }               from '@angular/core'
import { output }                     from '@angular/core'
import type { ControlValueAccessor }  from '@angular/forms'
import { NG_VALUE_ACCESSOR }          from '@angular/forms'
import { mergeClasses }               from '@newt-js/ui/core'
import { noopFn }                     from '@newt-js/ui/core'
import { UiInputGroup }               from '@newt-js/ui/input-group'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { inputGroupTextAreaVariants } from './textarea.variants'
import { textareaVariants }           from './textarea.variants'

type OnTouchedType = () => void
type OnChangeType = (value: string) => void

@Component({
  selector: 'textarea[ui-textarea]',
  template: '',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiTextarea),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[attr.data-slot]': 'parentGroup ? "input-group-control" : "textarea"',
    '[class]': 'classes()',
    '(input)': 'updateValue($event.target)',
    '(blur)': 'onBlur()',
  },
  exportAs: 'uiTextarea',
})
export class UiTextarea implements ControlValueAccessor {
  readonly parentGroup = inject(UiInputGroup, { optional: true })
  private readonly elementRef = inject(ElementRef<HTMLTextAreaElement>)

  private onTouchedFn: OnTouchedType = noopFn
  private onChangeFn: OnChangeType = noopFn

  readonly class = input<ClassValue>('')
  readonly value = input<string>('')
  readonly valueChange = output<string>()

  /** Follows `value`; a form writes here, so its writes emit nothing. */
  protected readonly current = linkedSignal(() => this.value())

  protected readonly classes = computed(() =>
    mergeClasses(textareaVariants(), this.parentGroup ? inputGroupTextAreaVariants() : '', this.class()),
  )

  constructor() {
    effect(() => {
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
    const el = target as HTMLTextAreaElement | null
    const value = el?.value ?? ''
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
}
