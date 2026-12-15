import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { computed }                  from '@angular/core'
import { inject }                    from '@angular/core'
import { input }                     from '@angular/core'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { mergeClasses }              from '../../utils/merge-classes'
import { UiInputOtp }                from './input-otp'
import { inputOtpSeparatorVariants } from './input-otp.variants'

@Component({
  selector: 'ui-input-otp-separator, [ui-input-otp-separator]',
  template: `
    <div [class]="classes()">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <line x1="5" y1="12" x2="19" y2="12" />
      </svg>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'aria-hidden': 'true',
    '[attr.data-slot]': '"input-otp-separator"',
    '[attr.data-input-otp-separator]': '""',
  },
  exportAs: 'uiInputOtpSeparator',
})
export class UiInputOtpSeparator {
  private readonly inputOtp = inject(UiInputOtp, { optional: true })

  readonly class = input<ClassValue>('')

  readonly classes = computed(() =>
    mergeClasses(inputOtpSeparatorVariants({ size: this.inputOtp?.size() ?? 'default' }), this.class()),
  )
}
