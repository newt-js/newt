import { Directionality }          from '@angular/cdk/bidi'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { progressVariants }        from './progress.variants'

@Component({
  selector: 'z-progress',
  template: `
    <div data-slot="progress-indicator" class="cn-progress-indicator" [style.transform]="indicatorTransform()"></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'progress',
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    '[attr.aria-valuenow]': 'clampedValue()',
    '[class]': 'classes()',
  },
  exportAs: 'zProgress',
})
export class ZardProgressComponent {
  private readonly directionality = inject(Directionality);
  readonly value = input(0);
  readonly class = input<ClassValue>('');

  protected readonly clampedValue = computed(() => {
    const v = this.value();
    if (v > 100) {
      return 100;
    }
    if (v < 0) {
      return 0;
    }
    return v;
  });

  /** The indicator slides in from the start edge: from the left in LTR, from the right in RTL. */
  protected readonly indicatorTransform = computed(() => {
    const remaining = 100 - this.clampedValue();

    return this.directionality.valueSignal() === 'rtl' ? `translateX(${remaining}%)` : `translateX(-${remaining}%)`;
  });

  protected readonly classes = computed(() => mergeClasses(progressVariants(), this.class()));
}
