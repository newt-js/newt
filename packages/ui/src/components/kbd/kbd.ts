import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { kbdVariants }             from './kbd.variants'

@Component({
  selector: 'ui-kbd, [ui-kbd]',
  template: `
    <kbd data-slot="kbd" [class]="classes()"><ng-content /></kbd>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'contents' },
  exportAs: 'uiKbd',
})
export class UiKbd {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(kbdVariants(), this.class()))
}
