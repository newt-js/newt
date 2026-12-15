import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { ZardCarouselComponent }   from './carousel.component'
import { carouselItemVariants }    from './carousel.variants'

@Component({
  selector: 'z-carousel-item',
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
  exportAs: 'zCarouselItem',
})
export class ZardCarouselItemComponent {
  readonly #parent = inject(ZardCarouselComponent);

  readonly #orientation = computed<'horizontal' | 'vertical'>(() => this.#parent.zOrientation());
  readonly class = input<ClassValue>('');
  protected readonly classes = computed(() =>
    mergeClasses(carouselItemVariants({ zOrientation: this.#orientation() }), this.class()),
  );
}
