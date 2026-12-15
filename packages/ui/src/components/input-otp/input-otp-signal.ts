import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { effect }                  from '@angular/core'
import { forwardRef }              from '@angular/core'
import { model }                   from '@angular/core'
import { untracked }               from '@angular/core'
import type { FormValueControl }   from '@angular/forms/signals'
// --------------------------------------------------------
import { UiInputOtp }              from './input-otp'

@Component({
  selector: 'ui-input-otp-signal, [ui-input-otp-signal]',
  template: `
    <div [class]="classes()" [attr.data-input-otp-container]="''">
      @if (!hasSlots()) {
        @for (i of range(); track i) {
          <input
            #otpInput
            type="text"
            [value]="tokens()[i - 1] || ''"
            [attr.maxlength]="1"
            [attr.inputmode]="inputMode()"
            [attr.autocomplete]="'one-time-code'"
            [attr.aria-label]="ariaLabel(i)"
            [disabled]="disabled()"
            [readonly]="readonly()"
            [class]="slotClasses(i - 1)"
            (input)="onInput($event, i - 1)"
            (focus)="onInputFocus($event, i - 1)"
            (blur)="onInputBlur()"
            (paste)="onPaste($event)"
            (keydown)="onKeyDown($event)"
          />
        }
      }
      <ng-content />
    </div>
  `,
  providers: [
    {
      provide: UiInputOtp,
      useExisting: forwardRef(() => UiInputOtpSignal),
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[attr.data-disabled]': 'disabled() ? "" : null',
  },
  exportAs: 'uiInputOtpSignal',
})
export class UiInputOtpSignal extends UiInputOtp implements FormValueControl<string> {
  readonly value = model<string>('')
  override readonly disabled = model<boolean>(false)

  constructor() {
    super()

    effect(() => {
      const next = this.value() ?? ''
      const current = untracked(() => this.tokens().join(''))
      if (current !== next) {
        super.writeValue(next)
      }
    })
  }

  protected override emitValue(newValue: string): void {
    this.value.set(newValue)
  }
}
