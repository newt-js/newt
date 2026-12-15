import { CdkMenu }                       from '@angular/cdk/menu'
import { Directive }                     from '@angular/core'
import { computed }                      from '@angular/core'
import { inject }                        from '@angular/core'
import { input }                         from '@angular/core'
import type { ClassValue }               from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                  from '../../utils/merge-classes'
import { UiNavigationMenuService }       from './navigation-menu.service'
import { navigationMenuContentVariants } from './navigation-menu.variants'

/** In the shared viewport it is plain content, as the viewport draws the surface; in overlay mode it is the popup. */
@Directive({
  selector: '[ui-navigation-menu-content]',
  host: {
    '[class]': 'classes()',
    'data-slot': 'navigation-menu-content',
    tabindex: '0',
    '[attr.data-state]': "'open'",
    '[attr.data-motion]': 'motion()',
  },
  // No focus trap: the popup is not a modal, and a trap would focus a link on open, lighting up one the pointer never
  // touched. `CdkMenu` handles the keyboard.
  hostDirectives: [CdkMenu],
  exportAs: 'uiNavigationMenuContent',
})
export class UiNavigationMenuContent {
  private readonly service = inject(UiNavigationMenuService, { optional: true })

  readonly class = input<ClassValue>('')

  private readonly isViewportMode = computed(() => this.service?.viewport() ?? false)

  // The direction the content slides in from when the viewport moves between two triggers.
  protected readonly motion = computed(() => (this.isViewportMode() ? this.service?.motion() : null))

  protected readonly classes = computed(() =>
    mergeClasses(navigationMenuContentVariants({ viewport: this.isViewportMode() }), this.class()),
  )
}
