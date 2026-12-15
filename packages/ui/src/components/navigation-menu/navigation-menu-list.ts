import { Directive }                  from '@angular/core'
import { computed }                   from '@angular/core'
import { input }                      from '@angular/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { mergeClasses }               from '../../utils/merge-classes'
import { navigationMenuListVariants } from './navigation-menu.variants'

@Directive({
  selector: '[ui-navigation-menu-list]',
  host: {
    '[class]': 'classes()',
    'data-slot': 'navigation-menu-list',
  },
  exportAs: 'uiNavigationMenuList',
})
export class UiNavigationMenuList {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(navigationMenuListVariants(), this.class()))
}
