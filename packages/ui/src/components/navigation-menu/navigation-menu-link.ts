import type { BooleanInput }                from '@angular/cdk/coercion'
import { CDK_MENU }                         from '@angular/cdk/menu'
import { CdkMenuItem }                      from '@angular/cdk/menu'
import { Directive }                        from '@angular/core'
import { ElementRef }                       from '@angular/core'
import { booleanAttribute }                 from '@angular/core'
import { computed }                         from '@angular/core'
import { effect }                           from '@angular/core'
import { inject }                           from '@angular/core'
import { input }                            from '@angular/core'
import { signal }                           from '@angular/core'
import { untracked }                        from '@angular/core'
import type { ClassValue }                  from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                     from '../../utils/merge-classes'
import type { UiNavigationMenuLinkVariant } from './navigation-menu.variants'
import { navigationMenuLinkVariants }       from './navigation-menu.variants'

/** Pair `[active]` with `routerLinkActive` to mark the link of the current route. */
@Directive({
  selector: 'button[ui-navigation-menu-link], a[ui-navigation-menu-link], [ui-navigation-menu-link]',
  host: {
    '[class]': 'classes()',
    'data-slot': 'navigation-menu-link',
    '[attr.role]': 'role()',
    '[attr.data-orientation]': "'horizontal'",
    '[attr.data-state]': 'isOpenState()',
    '[attr.data-active]': "active() ? '' : undefined",
    '[attr.aria-current]': "active() ? 'page' : undefined",
    '[attr.aria-disabled]': "disabled() ? '' : undefined",
    '[attr.data-disabled]': "disabled() ? '' : undefined",
    '[attr.disabled]': 'isButton && disabled() ? "" : null',
    '[attr.data-highlighted]': "highlightedState() ? '' : undefined",
    // The pointer does not move the focus, or `focus:bg-muted` and the ring would stay on the last link it crossed.
    '(focus)': 'onFocus()',
    '(blur)': 'onBlur()',
    '(click)': 'onClick($event)',
    '(keydown.enter)': 'onClick($event)',
    '(keydown.space)': 'onClick($event)',
  },
  hostDirectives: [
    {
      directive: CdkMenuItem,
      outputs: ['cdkMenuItemTriggered: menuItemTriggered'],
    },
  ],
  exportAs: 'uiNavigationMenuLink',
})
export class UiNavigationMenuLink {
  private readonly cdkMenuItem = inject(CdkMenuItem, { host: true })
  // Present only inside a `[ui-navigation-menu-content]`, which is a `CdkMenu`.
  private readonly parentMenu = inject(CDK_MENU, { optional: true })

  readonly disabled = input<boolean, BooleanInput>(false, { transform: booleanAttribute })
  readonly inset = input<boolean, BooleanInput>(false, { transform: booleanAttribute })
  readonly active = input<boolean, BooleanInput>(false, { transform: booleanAttribute })
  readonly variant = input<UiNavigationMenuLinkVariant>('default')
  readonly class = input<ClassValue>('')

  private readonly isFocused = signal(false)
  // Only a button takes `disabled`; a link stays focusable and says it through `aria-disabled`.
  protected readonly isButton = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'BUTTON'

  // `role="menuitem"` is valid only inside a menu (axe: `aria-required-parent`); on the bar the anchor keeps its own
  // `link` role.
  protected readonly role = computed(() => (this.parentMenu ? 'menuitem' : null))

  protected readonly isOpenState = computed(() => this.cdkMenuItem.isMenuOpen())

  protected readonly highlightedState = computed(() => this.isFocused())

  protected readonly classes = computed(() =>
    mergeClasses(
      navigationMenuLinkVariants({
        inset: this.inset(),
        variant: this.variant(),
      }),
      this.class(),
    ),
  )

  constructor() {
    effect(() => {
      const disabled = this.disabled()
      untracked(() => {
        this.cdkMenuItem.disabled = disabled
      })
    })
  }

  onFocus(): void {
    if (!this.disabled()) {
      this.isFocused.set(true)
    }
  }

  onBlur(): void {
    this.isFocused.set(false)
  }

  onClick(event: Event) {
    if (this.disabled()) {
      event.preventDefault()
      event.stopPropagation()
    }
  }
}
