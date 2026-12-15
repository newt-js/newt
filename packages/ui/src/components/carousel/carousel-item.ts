import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { UiCarousel }              from './carousel'
import { carouselItemVariants }    from './carousel.variants'

@Component({
  selector: 'ui-carousel-item',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'carousel-item',
    '[class]': 'classes()',
    role: 'group',
    'aria-roledescription': 'slide',
  },
  exportAs: 'uiCarouselItem',
})
export class UiCarouselItem {
  readonly #parent = inject(UiCarousel)

  readonly #orientation = computed<'horizontal' | 'vertical'>(() => this.#parent.orientation())
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() =>
    mergeClasses(carouselItemVariants({ orientation: this.#orientation() }), this.class()),
  )
}
