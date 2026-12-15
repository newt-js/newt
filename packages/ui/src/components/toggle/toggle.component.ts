import { ChangeDetectionStrategy }     from '@angular/core'
import { Component }                   from '@angular/core'
import { ViewEncapsulation }           from '@angular/core'
import { booleanAttribute }            from '@angular/core'
import { computed }                    from '@angular/core'
import { forwardRef }                  from '@angular/core'
import { input }                       from '@angular/core'
import { linkedSignal }                from '@angular/core'
import { model }                       from '@angular/core'
import { output }                      from '@angular/core'
import type { ControlValueAccessor }   from '@angular/forms'
import { NG_VALUE_ACCESSOR }           from '@angular/forms'
import type { ClassValue }             from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                from '../../utils/merge-classes'
import type { ZardToggleSizeVariants } from './toggle.variants'
import type { ZardToggleTypeVariants } from './toggle.variants'
import { toggleVariants }              from './toggle.variants'

type OnTouchedType = () => void;
type OnChangeType = (value: boolean) => void;

@Component({
  selector: 'z-toggle',
  template: `
    <button
      type="button"
      data-slot="toggle"
      [attr.aria-label]="zAriaLabel()"
      [attr.aria-pressed]="zValue()"
      [attr.data-state]="state()"
      [class]="classes()"
      [disabled]="disabled()"
      (click)="toggle()"
    >
      <ng-content />
    </button>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ZardToggleComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '(mouseenter)': 'handleHover()',
  },
  exportAs: 'zToggle',
})
export class ZardToggleComponent implements ControlValueAccessor {
  readonly zValue = model(false);
  readonly zDisabled = input(false, { transform: booleanAttribute });
  readonly zType = input<ZardToggleTypeVariants>('default');
  readonly zSize = input<ZardToggleSizeVariants>('default');
  readonly zAriaLabel = input.required<string>();
  readonly class = input<ClassValue>('');

  readonly zToggleClick = output<void>();
  readonly zToggleHover = output<void>();
  readonly zToggleChange = output<boolean>();

  protected readonly state = computed(() => (this.zValue() ? 'on' : 'off'));

  protected readonly disabled = linkedSignal(() => this.zDisabled());

  protected readonly classes = computed(() =>
    mergeClasses(toggleVariants({ zSize: this.zSize(), zType: this.zType() }), this.class()),
  );

  private onTouched: OnTouchedType = () => {};
  private onChangeFn: OnChangeType = () => {};

  handleHover() {
    this.zToggleHover.emit();
  }

  toggle() {
    if (this.disabled()) {
      return;
    }

    this.zValue.update(v => !v);

    this.zToggleClick.emit();
    this.zToggleChange.emit(this.zValue());
    this.onChangeFn(this.zValue());
    this.onTouched();
  }

  writeValue(val: boolean): void {
    this.zValue.set(val);
  }

  registerOnChange(fn: any): void {
    this.onChangeFn = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }
}
