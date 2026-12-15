import { Directive }                  from '@angular/core'
import { ElementRef }                 from '@angular/core'
import type { TemplateRef }           from '@angular/core'
import { ViewContainerRef }           from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { effect }                     from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { output }                     from '@angular/core'
// --------------------------------------------------------
import type { UiDropdownMenuContent } from '../dropdown/dropdown-menu-content'
import { UiDropdownService }          from '../dropdown/dropdown.service'
import { UiContextMenuService }       from './context-menu.service'

/**
 * Opens `[contextMenuTriggerFor]` at the pointer instead of the browser's menu, or at the element's centre on the
 * `ContextMenu` key and `Shift + F10`. `[disabled]` gives the native menu back.
 */
@Directive({
  selector: '[ui-context-menu]',
  host: {
    'data-slot': 'context-menu-trigger',
    class: 'select-none',
    // The iOS long-press callout would race the menu for the same gesture.
    '[style.-webkit-touch-callout]': '"none"',
    // Focusable for the keyboard, but with no ARIA: `aria-haspopup` and `aria-expanded` are invalid on a generic
    // element, and the menu, a `role="menu"` that takes the focus, announces itself.
    '[attr.tabindex]': 'disabled() ? null : "0"',
    '[attr.data-state]': 'isOpen() ? "open" : "closed"',
    '[attr.data-disabled]': 'disabled() || null',
    '(contextmenu)': 'onContextMenu($event)',
    '(keydown)': 'onKeydown($event)',
  },
  exportAs: 'uiContextMenu',
})
export class UiContextMenu {
  private readonly contextMenuService = inject(UiContextMenuService)
  private readonly dropdownService = inject(UiDropdownService)
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly viewContainerRef = inject(ViewContainerRef)

  readonly contextMenuTriggerFor = input.required<UiDropdownMenuContent | TemplateRef<void>>()
  readonly disabled = input(false, { transform: booleanAttribute })

  readonly visibleChange = output<boolean>()

  /** Open and owned by this trigger: several may share a page, one menu is open at a time. */
  readonly isOpen = computed(
    () => this.dropdownService.isOpen() && this.dropdownService.getTriggerElement() === this.elementRef,
  )

  private lastEmitted = false

  constructor() {
    effect(() => {
      const visible = this.isOpen()
      if (visible === this.lastEmitted) {
        return
      }

      this.lastEmitted = visible
      this.visibleChange.emit(visible)
    })
  }

  open(origin?: MouseEvent): void {
    if (this.disabled()) {
      return
    }

    this.contextMenuService.create(origin ?? this.elementCenter(), this.contextMenuTriggerFor(), {
      focusOrigin: this.elementRef,
      viewContainerRef: this.viewContainerRef,
    })
  }

  close(): void {
    if (this.isOpen()) {
      this.contextMenuService.close()
    }
  }

  protected onContextMenu(event: MouseEvent): void {
    if (this.disabled()) {
      return
    }

    // Stopped, so a nested trigger wins over the one around it instead of both opening.
    event.preventDefault()
    event.stopPropagation()

    this.open(event)
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) {
      return
    }

    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault()
      this.open()
    }
  }

  private elementCenter(): { x: number, y: number } {
    const rect = this.elementRef.nativeElement.getBoundingClientRect()
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  }
}
