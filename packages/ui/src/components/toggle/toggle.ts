import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { booleanAttribute }          from '@angular/core'
import { computed }                  from '@angular/core'
import { forwardRef }                from '@angular/core'
import { input }                     from '@angular/core'
import { linkedSignal }              from '@angular/core'
import { model }                     from '@angular/core'
import { output }                    from '@angular/core'
import type { ControlValueAccessor } from '@angular/forms'
import { NG_VALUE_ACCESSOR }         from '@angular/forms'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { mergeClasses }              from '../../utils/merge-classes'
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
      [attr.aria-pressed]="value()"
      [attr.data-state]="state()"
      [class]="classes()"
      [disabled]="isDisabled()"
      (click)="toggle()"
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
  host: {
    '(mouseenter)': 'handleHover()',
  },
  exportAs: 'uiToggle',
})
export class UiToggle implements ControlValueAccessor {
  readonly value = model(false)
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly variant = input<UiToggleVariant>('default')
  readonly size = input<UiToggleSize>('default')
  readonly ariaLabel = input.required<string>()
  readonly class = input<ClassValue>('')

  readonly toggleClick = output<void>()
  readonly toggleHover = output<void>()
  readonly toggleChange = output<boolean>()

  protected readonly state = computed(() => (this.value() ? 'on' : 'off'))

  protected readonly isDisabled = linkedSignal(() => this.disabled())

  protected readonly classes = computed(() =>
    mergeClasses(toggleVariants({ size: this.size(), variant: this.variant() }), this.class()),
  )

  private onTouched: OnTouchedType = () => {}
  private onChangeFn: OnChangeType = () => {}

  handleHover() {
    this.toggleHover.emit()
  }

  toggle() {
    if (this.isDisabled()) {
      return
    }

    this.value.update(v => !v)

    this.toggleClick.emit()
    this.toggleChange.emit(this.value())
    this.onChangeFn(this.value())
    this.onTouched()
  }

  writeValue(val: boolean): void {
    this.value.set(val)
  }

  registerOnChange(fn: any): void {
    this.onChangeFn = fn
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled)
  }
}
