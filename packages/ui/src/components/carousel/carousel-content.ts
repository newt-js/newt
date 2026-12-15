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
import { carouselContentVariants } from './carousel.variants'

@Component({
  selector: 'ui-carousel-content',
  imports: [],
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'carousel-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiCarouselContent',
})
export class UiCarouselContent {
  readonly #parent = inject(UiCarousel)
  readonly #orientation = computed<'horizontal' | 'vertical'>(() => this.#parent.orientation())
  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() =>
    mergeClasses(carouselContentVariants({ orientation: this.#orientation() }), this.class()),
  )
}
