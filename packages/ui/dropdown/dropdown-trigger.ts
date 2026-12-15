import { Directive }                  from '@angular/core'
import { ElementRef }                 from '@angular/core'
import { ViewContainerRef }           from '@angular/core'
import { afterNextRender }            from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
// --------------------------------------------------------
import type { UiDropdownMenuContent } from './dropdown-menu-content'
import type { UiDropdownPlacement }   from './dropdown.service'
import { UiDropdownService }          from './dropdown.service'

@Directive({
  selector: '[ui-dropdown]',
  host: {
    'data-slot': 'dropdown-menu-trigger',
    '[attr.tabindex]': '0',
    '[attr.role]': '"button"',
    '[attr.aria-haspopup]': '"menu"',
    '[attr.aria-expanded]': 'isThisDropdownOpen()',
    '[attr.aria-disabled]': 'disabled()',
    '[attr.data-state]': 'isThisDropdownOpen() ? "open" : "closed"',
    '[attr.data-disabled]': 'disabled() || null',
    '[attr.disabled]': 'disabled() ? "" : null',
    '(click.prevent-with-stop)': 'onClick()',
    '(mouseenter)': 'onHoverToggle($event)',
    '(mouseleave)': 'onHoverToggle($event)',
    '(keydown.{enter,space}.prevent-with-stop)': 'toggleDropdown()',
    '(keydown.arrowdown.prevent)': 'openDropdown()',
  },
  exportAs: 'uiDropdown',
})
export class UiDropdown {
  private readonly elementRef = inject(ElementRef)
  private readonly viewContainerRef = inject(ViewContainerRef)
  protected readonly dropdownService = inject(UiDropdownService)

  protected readonly isThisDropdownOpen = computed(
    () => this.dropdownService.isOpen() && this.dropdownService.getTriggerElement() === this.elementRef,
  )

  readonly dropdownMenu = input<UiDropdownMenuContent>()
  readonly trigger = input<'click' | 'hover'>('click')
  readonly disabled = input(false, { transform: booleanAttribute })

  constructor() {
    // After the first render: interpolated text (`{{ title() }}`) is not in the DOM yet during ngOnInit.
    afterNextRender(() => {
      const element = this.elementRef.nativeElement
      if (!element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby')) {
        const label = element.textContent?.trim()
        element.setAttribute('aria-label', label?.length ? label : 'Open menu')
      }
    })
  }

  protected onClick() {
    if (this.trigger() !== 'click') {
      return
    }

    this.toggleDropdown()
  }

  protected onHoverToggle(event: MouseEvent) {
    if (this.trigger() !== 'hover' || this.disabled()) {
      return
    }

    if (event.type === 'mouseenter') {
      this.openDropdown()
    } else if (event.type === 'mouseleave') {
      this.closeDropdown()
    }
  }

  protected toggleDropdown() {
    if (this.disabled()) {
      return
    }

    const menuContent = this.dropdownMenu()
    if (menuContent) {
      this.dropdownService.toggle(
        this.elementRef,
        menuContent.contentTemplate(),
        this.viewContainerRef,
        this.placementOf(menuContent),
      )
    }
  }

  protected openDropdown() {
    if (this.disabled()) {
      return
    }

    const menuContent = this.dropdownMenu()
    if (menuContent && !this.dropdownService.isOpen()) {
      this.dropdownService.toggle(
        this.elementRef,
        menuContent.contentTemplate(),
        this.viewContainerRef,
        this.placementOf(menuContent),
      )
    }
  }

  // The content owns `side`, `align` and `sideOffset`.
  private placementOf(menuContent: UiDropdownMenuContent): UiDropdownPlacement {
    return {
      side: menuContent.side(),
      align: menuContent.align(),
      sideOffset: menuContent.sideOffset(),
    }
  }

  protected closeDropdown() {
    this.dropdownService.close()
  }
}
