import { Directive }                  from '@angular/core'
import { ElementRef }                 from '@angular/core'
import type { OnDestroy }             from '@angular/core'
import { ViewContainerRef }           from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { effect }                     from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { model }                      from '@angular/core'
import { untracked }                  from '@angular/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { mergeClasses }               from '../../utils/merge-classes'
import type { UiDropdownMenuContent } from '../dropdown/dropdown-menu-content'
import { UiDropdownService }          from '../dropdown/dropdown.service'
import { UiMenubar }                  from './menubar'
import type { UiMenubarItem }         from './menubar'
import { menubarTriggerVariants }     from './menubar.variants'

// The bar's padding sits between the trigger and the menu, so the bar adds these on top of what the content asks for.
const BAR_SIDE_OFFSET = 4
const BAR_ALIGN_OFFSET = -4

/** A button inside `ui-menubar`; `menubarMenu` points at a `ui-dropdown-menu-content`. */
@Directive({
  selector: '[ui-menubar-trigger]',
  host: {
    '[class]': 'classes()',
    'data-slot': 'menubar-trigger',
    role: 'menuitem',
    'aria-haspopup': 'menu',
    '[attr.aria-expanded]': 'isOpen()',
    '[attr.aria-disabled]': 'disabled() || null',
    '[attr.disabled]': 'disabled() ? "" : null',
    '[attr.data-state]': 'isOpen() ? "open" : "closed"',
    '[attr.data-disabled]': 'disabled() || null',
    '[attr.tabindex]': 'isTabbable() ? 0 : -1',
    '(click)': 'onClick()',
    '(mouseenter)': 'onMouseEnter()',
    '(focus)': 'menubar.setActive(element)',
    '(keydown)': 'onKeydown($event)',
    '(keyup)': 'onKeyup($event)',
  },
  exportAs: 'uiMenubarTrigger',
})
export class UiMenubarTrigger implements UiMenubarItem, OnDestroy {
  protected readonly menubar = inject(UiMenubar)
  private readonly dropdownService = inject(UiDropdownService)
  private readonly viewContainerRef = inject(ViewContainerRef)
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)

  readonly menubarMenu = input.required<UiDropdownMenuContent>()
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly visible = model(false)
  readonly class = input<ClassValue>('')

  readonly element = this.elementRef.nativeElement

  // Open and owned by this trigger: the service holds one menu for the whole page.
  protected readonly isOpen = computed(
    () => this.dropdownService.isOpen() && this.dropdownService.getTriggerElement() === this.elementRef,
  )

  protected readonly isTabbable = computed(() => this.menubar.tabbableElement() === this.element)
  protected readonly classes = computed(() => mergeClasses(menubarTriggerVariants(), this.class()))

  constructor() {
    this.menubar.register(this)

    // `visible` mirrors the service. Only a change is written back, so a `visible` bound to `true` from the start is
    // not overwritten by the initial "closed" before the next effect opens the menu.
    let reportedOpen = false
    effect(() => {
      const open = this.isOpen()
      untracked(() => {
        if (open !== reportedOpen) {
          reportedOpen = open
          this.visible.set(open)
        }
      })
    })

    // A `visible` bound by the parent opens or closes the menu.
    effect(() => {
      const visible = this.visible() && !this.disabled()
      untracked(() => {
        if (visible && !this.isOpen()) {
          this.open()
        } else if (!visible && this.isOpen()) {
          this.dropdownService.close()
        }
      })
    })
  }

  ngOnDestroy(): void {
    this.menubar.unregister(this)
    if (this.isOpen()) {
      this.dropdownService.close()
    }
  }

  open(initialFocus?: 'first' | 'last'): void {
    if (this.disabled()) {
      return
    }

    const menu = this.menubarMenu()
    this.menubar.setActive(this.element)
    this.dropdownService.open(
      this.elementRef,
      menu.contentTemplate(),
      this.viewContainerRef,
      {
        side: menu.side(),
        align: menu.align(),
        sideOffset: menu.sideOffset() + BAR_SIDE_OFFSET,
        alignOffset: BAR_ALIGN_OFFSET,
      },
      { initialFocus, menu: 'menubar' },
    )
  }

  protected onClick(): void {
    if (this.disabled()) {
      return
    }

    if (this.isOpen()) {
      this.dropdownService.close()
    } else {
      this.open()
    }
  }

  // While a menu of the bar is open, pointing at another trigger switches to it at once.
  protected onMouseEnter(): void {
    if (!this.disabled() && !this.isOpen() && this.menubar.hasOpenMenu()) {
      this.open()
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) {
      return
    }

    const next = this.menubar.nextKey()
    const previous = next === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight'

    switch (event.key) {
      case next:
        event.preventDefault()
        this.menubar.focusAdjacent(this, 1, this.isOpen())
        return
      case previous:
        event.preventDefault()
        this.menubar.focusAdjacent(this, -1, this.isOpen())
        return
      case 'Home':
        event.preventDefault()
        this.menubar.focusEdge('first', this.isOpen())
        return
      case 'End':
        event.preventDefault()
        this.menubar.focusEdge('last', this.isOpen())
        return
      case 'ArrowDown':
      case 'Enter':
      case ' ':
        // Also keeps the browser from turning `Enter` and `Space` into a click that would toggle it back.
        event.preventDefault()
        this.openFromKeyboard('first')
        return
      case 'ArrowUp':
        event.preventDefault()
        this.openFromKeyboard('last')
        return
      case 'Tab':
        // The menu goes with the focus: one the pointer switched to does not have it.
        if (this.isOpen()) {
          this.dropdownService.close()
        }
        return
    }
  }

  // `Space` activates a button on key up, so cancelling the key down is not enough everywhere.
  protected onKeyup(event: KeyboardEvent): void {
    if (event.key === ' ') {
      event.preventDefault()
    }
  }

  private openFromKeyboard(initialFocus: 'first' | 'last'): void {
    if (this.isOpen()) {
      this.dropdownService.focusEdgeItem(initialFocus)
    } else {
      this.open(initialFocus)
    }
  }
}
