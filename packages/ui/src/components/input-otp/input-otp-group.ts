import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { inputOtpGroupVariants }   from './input-otp.variants'

@Component({
  selector: 'ui-input-otp-group, [ui-input-otp-group]',
  template: `
    <div [class]="classes()">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[attr.data-slot]': '"input-otp-group"',
    '[attr.data-input-otp-group]': '""',
  },
  exportAs: 'uiInputOtpGroup',
})
export class UiInputOtpGroup {
  readonly class = input<ClassValue>('')

  readonly classes = computed(() => mergeClasses(inputOtpGroupVariants(), this.class()))
}
