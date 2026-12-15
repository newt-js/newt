import { navigationMenuItemVariants } from '@/components/navigation-menu/navigation-menu.variants'
import { mergeClasses }               from '@/utils/merge-classes'
import { Directive }                  from '@angular/core'
import { computed }                   from '@angular/core'
import { input }                      from '@angular/core'
import type { ClassValue }            from 'clsx'

@Directive({
  selector: '[z-navigation-menu-item]',
  host: {
    '[class]': 'classes()',
    'data-slot': 'navigation-menu-item',
  },
  exportAs: 'zNavigationMenuItem',
})
export class ZardNavigationMenuItemDirective {
  readonly class = input<ClassValue>('');

  protected readonly classes = computed(() => mergeClasses(navigationMenuItemVariants(), this.class()));
}
