import type { BooleanInput }                 from '@angular/cdk/coercion'
import { PARENT_OR_NEW_MENU_STACK_PROVIDER } from '@angular/cdk/menu'
import { ChangeDetectionStrategy }           from '@angular/core'
import { Component }                         from '@angular/core'
import { ElementRef }                        from '@angular/core'
import { ViewEncapsulation }                 from '@angular/core'
import { booleanAttribute }                  from '@angular/core'
import { computed }                          from '@angular/core'
import { effect }                            from '@angular/core'
import { inject }                            from '@angular/core'
import { input }                             from '@angular/core'
import { numberAttribute }                   from '@angular/core'
import { viewChild }                         from '@angular/core'
import { mergeClasses }                      from '@newt-js/ui/core'
import type { ClassValue }                   from 'clsx'
// --------------------------------------------------------
import { UiNavigationMenuViewport }          from './navigation-menu-viewport'
import { UiNavigationMenuService }           from './navigation-menu.service'
import type { UiNavigationMenuAlign }        from './navigation-menu.variants'
import { navigationMenuVariants }            from './navigation-menu.variants'

/** With `viewport` on, the default, every trigger shares one animated popup; off, each opens its own overlay. */
@Component({
  selector: 'ui-navigation-menu, [ui-navigation-menu]',
  imports: [UiNavigationMenuViewport],
  template: `
    <ng-content />

    @if (viewport()) {
      <ui-navigation-menu-viewport />
    }
  `,
  // The menu stack is for links declared straight on an item, with no content above to provide one.
  providers: [UiNavigationMenuService, PARENT_OR_NEW_MENU_STACK_PROVIDER],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
    'data-slot': 'navigation-menu',
    '[attr.data-viewport]': 'viewport()',
    '(mouseenter)': 'onMouseEnter()',
    '(mouseleave)': 'onMouseLeave()',
    '(keydown.escape)': 'onEscape()',
  },
  exportAs: 'uiNavigationMenu',
})
export class UiNavigationMenu {
  private readonly service = inject(UiNavigationMenuService)
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly viewportRef = viewChild(UiNavigationMenuViewport)

  readonly class = input<ClassValue>('')
  readonly viewport = input<boolean, BooleanInput>(true, { transform: booleanAttribute })
  readonly align = input<UiNavigationMenuAlign>('start')
  /** How long the popup stays after the pointer leaves, in ms. */
  readonly closeDelay = input(100, { transform: numberAttribute })

  protected readonly classes = computed(() => mergeClasses(navigationMenuVariants(), this.class()))

  constructor() {
    this.service.rootElement.set(this.elementRef.nativeElement)

    effect(() => this.service.viewport.set(this.viewport()))
    effect(() => this.service.closeDelay.set(this.closeDelay()))
    effect(() => this.viewportRef()?.align.set(this.align()))
  }

  protected onMouseEnter(): void {
    this.service.cancelScheduledClose()
  }

  protected onMouseLeave(): void {
    this.service.scheduleClose()
  }

  protected onEscape(): void {
    this.service.close()
  }
}
