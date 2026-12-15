import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { skeletonVariants }        from './skeleton.variants'

@Component({
  selector: 'ui-skeleton',
  template: `
    <div data-slot="skeleton" [class]="classes()"></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'block',
    // A placeholder carries no information; announcing it only adds noise.
    'aria-hidden': 'true',
  },
  exportAs: 'uiSkeleton',
})
export class UiSkeleton {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(skeletonVariants(), this.class()))
}
