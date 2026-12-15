import { Directionality }          from '@angular/cdk/bidi'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { DOCUMENT }                from '@angular/core'
import { DestroyRef }              from '@angular/core'
import { ElementRef }              from '@angular/core'
import type { Signal }             from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { afterNextRender }         from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { signal }                  from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { UiDropdownService }       from '../dropdown/dropdown.service'
import { menubarVariants }         from './menubar.variants'

/** What the bar knows of a trigger: an interface, so the bar never imports the trigger. */
export interface UiMenubarItem {
  readonly element: HTMLElement
  readonly disabled: Signal<boolean>
  open(initialFocus?: 'first' | 'last'): void
}

const MENU_SELECTOR = '[role="menu"]'

/**
 * Owns what its menus share: one tab stop over the triggers, `←/→` between them, which also switches the open menu,
 * and `Tab`, which leaves the bar and closes the menu.
 */
@Component({
  selector: 'ui-menubar, [ui-menubar]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
    'data-slot': 'menubar',
    role: 'menubar',
    'aria-orientation': 'horizontal',
  },
  exportAs: 'uiMenubar',
})
export class UiMenubar {
  private readonly dropdownService = inject(UiDropdownService)
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly directionality = inject(Directionality, { optional: true })
  private readonly document = inject(DOCUMENT)
  private readonly destroyRef = inject(DestroyRef)

  readonly class = input<ClassValue>('')

  private readonly items = signal<UiMenubarItem[]>([])
  private readonly activeElement = signal<HTMLElement | null>(null)

  protected readonly classes = computed(() => mergeClasses(menubarVariants(), this.class()))

  /** The one trigger in the tab order: the last focused, else the first enabled. */
  readonly tabbableElement = computed(() => {
    const enabled = this.enabledItems()
    const active = this.activeElement()
    return enabled.find(item => item.element === active)?.element ?? enabled[0]?.element ?? null
  })

  readonly hasOpenMenu = computed(() => this.openItem() !== undefined)

  constructor() {
    // Capture phase: the bar must see `Tab` before a submenu closes the surface, and the arrows before the rows do.
    afterNextRender(() => {
      const onKeydown = (event: KeyboardEvent) => this.onDocumentKeydown(event)
      this.document.addEventListener('keydown', onKeydown, true)
      this.destroyRef.onDestroy(() => this.document.removeEventListener('keydown', onKeydown, true))
    })
  }

  register(item: UiMenubarItem): void {
    this.items.update(items => [...items, item])
  }

  unregister(item: UiMenubarItem): void {
    this.items.update(items => items.filter(current => current !== item))
  }

  setActive(element: HTMLElement): void {
    this.activeElement.set(element)
  }

  isRtl(): boolean {
    return this.directionality?.value === 'rtl'
  }

  /** The key to the next trigger, which depends on the bar's direction. */
  nextKey(): 'ArrowRight' | 'ArrowLeft' {
    return this.isRtl() ? 'ArrowLeft' : 'ArrowRight'
  }

  /** Wraps around and skips the disabled triggers. */
  focusAdjacent(from: UiMenubarItem, delta: 1 | -1, openMenu: boolean): void {
    const enabled = this.enabledItems()
    if (enabled.length === 0) {
      return
    }

    const index = enabled.indexOf(from)
    const target =
      index === -1
        ? enabled[delta > 0 ? 0 : enabled.length - 1]
        : enabled[(index + delta + enabled.length) % enabled.length]
    this.moveTo(target, openMenu)
  }

  focusEdge(edge: 'first' | 'last', openMenu: boolean): void {
    const enabled = this.enabledItems()
    this.moveTo(edge === 'first' ? enabled[0] : enabled[enabled.length - 1], openMenu)
  }

  private moveTo(item: UiMenubarItem | undefined, openMenu: boolean): void {
    if (!item) {
      return
    }

    item.element.focus()
    this.setActive(item.element)
    if (openMenu) {
      item.open('first')
    }
  }

  private enabledItems(): UiMenubarItem[] {
    return this.items()
      .filter(item => !item.disabled())
      .sort((a, b) => (a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  }

  private openItem(): UiMenubarItem | undefined {
    if (!this.dropdownService.isOpen()) {
      return undefined
    }

    const trigger = this.dropdownService.getTriggerElement()?.nativeElement
    return this.items().find(item => item.element === trigger)
  }

  // The open menu lives in an overlay, outside the bar's subtree, so the bar's keys are taken at the document.
  private onDocumentKeydown(event: KeyboardEvent): void {
    const open = this.openItem()
    const { target } = event
    if (!open || !(target instanceof Element) || this.elementRef.nativeElement.contains(target)) {
      return
    }

    // Only keys pressed inside the open menu or its submenus: an input in a dialog must not close it on Tab nor switch
    // it with its arrows.
    const menu = target.closest(MENU_SELECTOR)
    if (!menu) {
      return
    }

    if (event.key === 'Tab') {
      // The focus goes back to the trigger first, so the browser moves on from there.
      this.dropdownService.close()
      open.element.focus()
      return
    }

    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return
    }

    const isNext = event.key === this.nextKey()
    const inSubmenu = menu.getAttribute('data-slot') === 'dropdown-menu-sub-content'
    const onSubTrigger = target.closest('[data-slot="dropdown-menu-sub-trigger"]') !== null
    // The row's own: the next arrow opens a submenu, the previous one closes the one it is in.
    if ((isNext && onSubTrigger) || (inSubmenu && !isNext)) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    this.focusAdjacent(open, isNext ? 1 : -1, true)
  }
}
