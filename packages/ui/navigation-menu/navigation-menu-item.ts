import { Directive }                  from '@angular/core'
import { computed }                   from '@angular/core'
import { input }                      from '@angular/core'
import { mergeClasses }               from '@newt-js/ui/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { navigationMenuItemVariants } from './navigation-menu.variants'

@Directive({
  selector: '[ui-navigation-menu-item]',
  host: {
    '[class]': 'classes()',
    'data-slot': 'navigation-menu-item',
  },
  exportAs: 'uiNavigationMenuItem',
})
export class UiNavigationMenuItem {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(navigationMenuItemVariants(), this.class()))
}
