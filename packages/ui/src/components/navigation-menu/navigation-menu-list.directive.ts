import { navigationMenuListVariants } from '@/components/navigation-menu/navigation-menu.variants'
import { mergeClasses }               from '@/utils/merge-classes'
import { Directive }                  from '@angular/core'
import { computed }                   from '@angular/core'
import { input }                      from '@angular/core'
import type { ClassValue }            from 'clsx'

@Directive({
  selector: '[z-navigation-menu-list]',
  host: {
    '[class]': 'classes()',
    'data-slot': 'navigation-menu-list',
  },
  exportAs: 'zNavigationMenuList',
})
export class ZardNavigationMenuListDirective {
  readonly class = input<ClassValue>('');

  protected readonly classes = computed(() => mergeClasses(navigationMenuListVariants(), this.class()));
}
