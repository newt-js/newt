import type { Direction }         from '@angular/cdk/bidi'
import { Directionality }         from '@angular/cdk/bidi'
import { Overlay }                from '@angular/cdk/overlay'
import { OverlayPositionBuilder } from '@angular/cdk/overlay'
import type { OverlayRef }        from '@angular/cdk/overlay'
import { TemplatePortal }         from '@angular/cdk/portal'
import { isPlatformBrowser }      from '@angular/common'
import type { ElementRef }        from '@angular/core'
import { Injectable }             from '@angular/core'
import { PLATFORM_ID }            from '@angular/core'
import type { Renderer2 }         from '@angular/core'
import { RendererFactory2 }       from '@angular/core'
import type { TemplateRef }       from '@angular/core'
import type { ViewContainerRef }  from '@angular/core'
import { inject }                 from '@angular/core'
import { signal }                 from '@angular/core'
import type { Subscription }      from 'rxjs'
import { filter }                 from 'rxjs'
// --------------------------------------------------------
import type { UiDropdownAlign }   from './dropdown-positions'
import type { UiDropdownSide }    from './dropdown-positions'
import { buildDropdownPositions } from './dropdown-positions'
import { bindMenuPointer }        from './menu-keyboard'
import { findMenuItemByChar }     from './menu-keyboard'
import { getMenuItems }           from './menu-keyboard'
import { highlightMenuItem }      from './menu-keyboard'
import { isTypeaheadKey }         from './menu-keyboard'
import { nextMenuIndex }          from './menu-keyboard'

/** A viewport coordinate a menu can be anchored to, instead of an element. */
export interface UiMenuOrigin {
  x: number
  y: number
}

export interface UiDropdownPlacement {
  side?: UiDropdownSide
  align?: UiDropdownAlign
  sideOffset?: number
  /** Shift along the aligned edge, in pixels; follows the trigger's direction. */
  alignOffset?: number
}

export interface UiDropdownOpenOptions {
  /** The row focused on opening, for a keyboard opening; without it the menu surface takes the focus. */
  initialFocus?: 'first' | 'last'
  /** Published as `data-menu` on the overlay, so a style can tell a menubar's rows from a dropdown's. */
  menu?: 'menubar'
}

@Injectable({
  providedIn: 'root',
})
export class UiDropdownService {
  private readonly overlay = inject(Overlay)
  private readonly overlayPositionBuilder = inject(OverlayPositionBuilder)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly rendererFactory = inject(RendererFactory2)
  // The direction of <html>, for a caller whose view container has no closer one.
  private readonly rootDirectionality = inject(Directionality, { optional: true })

  private overlayRef?: OverlayRef
  private portal?: TemplatePortal
  private readonly triggerRef = signal<ElementRef | undefined>(undefined)
  // Clicks on it do not count as outside: the trigger for a dropdown, whose toggle click would close the menu right
  // back; nothing for a context menu, which any click closes.
  private outsideClickExempt?: ElementRef
  // The right click that opens a context menu ends in an `auxclick`, which the CDK reports as an outside event. Only
  // that first one is dropped.
  private skipFirstAuxClick = false
  private renderer!: Renderer2
  private readonly focusedIndex = signal<number>(-1)
  private outsideClickSubscription!: Subscription
  private keydownSubscription?: Subscription
  private directionSubscription?: Subscription
  private unlisten: Array<() => void> = []
  // A menu replaced before its deferred keyboard setup fires must not run it.
  private focusTimer?: ReturnType<typeof setTimeout>

  readonly isOpen = signal(false)
  private readonly openings = signal(0)
  /** Counts openings. Switching menus never sets `isOpen` to false, so this is how a submenu learns its parent went. */
  readonly generation = this.openings.asReadonly()

  constructor() {
    this.renderer = this.rendererFactory.createRenderer(null, null)
  }

  toggle(
    triggerElement: ElementRef,
    template: TemplateRef<unknown>,
    viewContainerRef: ViewContainerRef,
    placement?: UiDropdownPlacement,
    options?: UiDropdownOpenOptions,
  ) {
    if (this.isOpen()) {
      this.close()
    } else {
      this.open(triggerElement, template, viewContainerRef, placement, options)
    }
  }

  /**
   * Opens `template` as the menu of `triggerElement`, after closing any menu already open (a menubar moving between
   * menus).
   */
  open(
    triggerElement: ElementRef,
    template: TemplateRef<unknown>,
    viewContainerRef: ViewContainerRef,
    placement?: UiDropdownPlacement,
    options?: UiDropdownOpenOptions,
  ) {
    if (this.isOpen()) {
      this.close()
    }

    this.triggerRef.set(triggerElement)
    this.outsideClickExempt = triggerElement
    this.skipFirstAuxClick = false
    const directionality = this.directionalityOf(viewContainerRef)
    this.createOverlay(triggerElement, placement, directionality?.value ?? 'ltr')
    if (options?.menu) {
      this.renderer.setAttribute(this.overlayRef?.hostElement, 'data-menu', options.menu)
    }
    this.watchDirection(directionality)
    this.attach(template, viewContainerRef, options?.initialFocus)
  }

  /** Opens at a viewport point, for a context menu. `Escape` and selecting a row give the focus to `focusOrigin`. */
  openAt(
    origin: UiMenuOrigin,
    template: TemplateRef<unknown>,
    viewContainerRef: ViewContainerRef,
    focusOrigin?: ElementRef,
  ) {
    if (this.isOpen()) {
      this.close()
    }

    this.triggerRef.set(focusOrigin)
    this.outsideClickExempt = undefined
    this.skipFirstAuxClick = true
    const directionality = this.directionalityOf(viewContainerRef)
    this.createPointOverlay(origin, directionality?.value ?? 'ltr')
    this.watchDirection(directionality)
    this.attach(template, viewContainerRef)
  }

  // The direction where the menu is declared, not the one of `<html>`.
  private directionalityOf(viewContainerRef: ViewContainerRef): Directionality | null {
    return viewContainerRef.injector.get(Directionality, null) ?? this.rootDirectionality
  }

  // A `[dir]` switch closes an open menu: it reopens with the new direction.
  private watchDirection(directionality: Directionality | null) {
    this.directionSubscription?.unsubscribe()
    this.directionSubscription = directionality?.change.subscribe(() => this.close())
  }

  private attach(
    template: TemplateRef<unknown>,
    viewContainerRef: ViewContainerRef,
    initialFocus?: UiDropdownOpenOptions['initialFocus'],
  ) {
    if (!this.overlayRef) {
      return
    }

    this.portal = new TemplatePortal(template, viewContainerRef)
    this.overlayRef.attach(this.portal)

    clearTimeout(this.focusTimer)
    this.focusTimer = setTimeout(() => {
      this.setupKeyboardNavigation()
      if (initialFocus) {
        this.focusEdgeItem(initialFocus)
      }
    }, 0)

    // `Escape` is taken at the overlay too: the CDK routes it to the top-most overlay whatever holds the focus, so the
    // menu closes even with the focus on the body, and an open submenu keeps its own `Escape`.
    this.keydownSubscription = this.overlayRef.keydownEvents().subscribe(event => {
      if (event.key !== 'Escape' || !this.isOpen()) {
        return
      }

      event.preventDefault()
      this.closeAndFocusTrigger()
    })

    const exempt = this.outsideClickExempt
    this.outsideClickSubscription = this.overlayRef
      .outsidePointerEvents()
      .pipe(filter(event => this.closesOnOutsideEvent(event, exempt)))
      .subscribe(() => {
        this.close()
      })
    this.openings.update(count => count + 1)
    this.isOpen.set(true)
  }

  private closesOnOutsideEvent(event: MouseEvent, exempt: ElementRef | undefined): boolean {
    if (this.skipFirstAuxClick && event.type === 'auxclick') {
      this.skipFirstAuxClick = false
      return false
    }

    return !exempt?.nativeElement.contains(event.target)
  }

  getTriggerElement(): ElementRef | undefined {
    return this.triggerRef()
  }

  focusEdgeItem(position: 'first' | 'last') {
    const items = this.getDropdownItems()
    this.focusItemAtIndex(items, position === 'first' ? 0 : items.length - 1)
  }

  close() {
    clearTimeout(this.focusTimer)
    if (this.overlayRef?.hasAttached()) {
      this.overlayRef.detach()
    }
    this.focusedIndex.set(-1)
    this.unlisten.forEach(unlisten => unlisten())
    this.unlisten = []
    this.destroyOverlay()
    this.isOpen.set(false)
    this.triggerRef.set(undefined)
    this.outsideClickExempt = undefined
  }

  closeAndReturnTrigger(): ElementRef | undefined {
    const trigger = this.triggerRef()
    this.close()
    return trigger
  }

  closeAndFocusTrigger() {
    const trigger = this.closeAndReturnTrigger()
    trigger?.nativeElement.focus()
  }

  private createOverlay(
    triggerElement: ElementRef,
    placement: UiDropdownPlacement | undefined,
    direction: Direction,
  ) {
    if (this.overlayRef) {
      this.destroyOverlay()
    }

    const positionStrategy = this.overlayPositionBuilder
      .flexibleConnectedTo(triggerElement)
      .withPositions(
        buildDropdownPositions(
          placement?.side ?? 'bottom',
          placement?.align ?? 'start',
          placement?.sideOffset ?? 4,
          direction === 'rtl',
          placement?.alignOffset ?? 0,
        ),
      )
      .withPush(false)

    this.overlayRef = this.overlay.create({
      positionStrategy,
      direction,
      hasBackdrop: false,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      maxHeight: 400,
    })

    this.publishTriggerWidth(triggerElement)
  }

  // On the overlay pane, so `w-(--ui-dropdown-menu-trigger-width)` makes a menu as wide as its trigger.
  private publishTriggerWidth(triggerElement: ElementRef) {
    if (!this.overlayRef || !isPlatformBrowser(this.platformId)) {
      return
    }

    const { width } = (triggerElement.nativeElement as HTMLElement).getBoundingClientRect()
    this.overlayRef.hostElement.style.setProperty('--ui-dropdown-menu-trigger-width', `${width}px`)
  }

  // Anchored to a zero-sized rect at the pointer: the four positions are the quadrants it can grow into, so it flips
  // instead of spilling out. Scrolling closes it, as it does a native context menu.
  private createPointOverlay(origin: UiMenuOrigin, direction: Direction) {
    if (this.overlayRef) {
      this.destroyOverlay()
    }

    const positionStrategy = this.overlayPositionBuilder
      .flexibleConnectedTo(origin)
      .withPositions([
        { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
        { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top' },
        { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
        { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom' },
      ])
      .withFlexibleDimensions(false)
      .withPush(true)

    this.overlayRef = this.overlay.create({
      positionStrategy,
      direction,
      hasBackdrop: false,
      scrollStrategy: this.overlay.scrollStrategies.close(),
    })
  }

  private destroyOverlay() {
    this.overlayRef?.dispose()
    this.overlayRef = undefined
    this.outsideClickSubscription?.unsubscribe()
    this.keydownSubscription?.unsubscribe()
    this.keydownSubscription = undefined
    this.directionSubscription?.unsubscribe()
    this.directionSubscription = undefined
  }

  private setupKeyboardNavigation() {
    if (!this.overlayRef?.hasAttached() || !isPlatformBrowser(this.platformId)) {
      return
    }

    const dropdownElement = this.overlayRef.overlayElement.querySelector('[role="menu"]') as HTMLElement
    if (!dropdownElement) {
      return
    }

    this.unlisten.push(
      this.renderer.listen(
        dropdownElement,
        'keydown.{arrowdown,arrowup,enter,space,escape,home,end}.prevent',
        (event: KeyboardEvent) => {
          const items = this.getDropdownItems()

          switch (event.key) {
            case 'ArrowDown':
              this.navigateItems(1, items)
              break
            case 'ArrowUp':
              this.navigateItems(-1, items)
              break
            case 'Enter':
            case ' ':
              this.selectFocusedItem(items)
              break
            case 'Escape': {
              const triggerToFocus = this.closeAndReturnTrigger()
              triggerToFocus?.nativeElement.focus()
              break
            }
            case 'Home':
              this.focusItemAtIndex(items, 0)
              break
            case 'End':
              this.focusItemAtIndex(items, items.length - 1)
              break
          }
        },
      ),
    )

    // A right click blurs the focused row: the surface takes the focus back, so it does not land on the body.
    this.unlisten.push(
      this.renderer.listen(dropdownElement, 'contextmenu', (event: MouseEvent) => {
        event.preventDefault()
        dropdownElement.focus()
      }),
    )

    this.unlisten.push(
      bindMenuPointer(dropdownElement, index => {
        if (index === -1) {
          this.focusedIndex.set(-1)
        } else {
          this.focusItemAtIndex(this.getDropdownItems(), index)
        }
      }),
    )

    this.unlisten.push(
      this.renderer.listen(dropdownElement, 'keydown', (event: KeyboardEvent) => {
        if (!isTypeaheadKey(event)) {
          return
        }

        const items = this.getDropdownItems()
        const match = findMenuItemByChar(items, event.key, this.focusedIndex())
        if (match === -1) {
          return
        }

        event.preventDefault()
        this.focusItemAtIndex(items, match)
      }),
    )

    dropdownElement.focus()
  }

  private getDropdownItems(): HTMLElement[] {
    if (!this.overlayRef?.hasAttached()) {
      return []
    }

    return getMenuItems(this.overlayRef.overlayElement)
  }

  private navigateItems(direction: number, items: HTMLElement[]) {
    this.focusItemAtIndex(items, nextMenuIndex(items, this.focusedIndex(), direction))
  }

  private focusItemAtIndex(items: HTMLElement[], index: number) {
    if (index >= 0 && index < items.length) {
      this.focusedIndex.set(index)
      this.updateItemFocus(items, index)
    }
  }

  private focusFirstItem() {
    const items = this.getDropdownItems()
    if (items.length > 0) {
      this.focusItemAtIndex(items, 0)
    }
  }

  private selectFocusedItem(items: HTMLElement[]) {
    const currentIndex = this.focusedIndex()
    if (currentIndex >= 0 && currentIndex < items.length) {
      const item = items[currentIndex]
      item.click()
    }
  }

  private updateItemFocus(items: HTMLElement[], focusedIndex: number) {
    highlightMenuItem(items, focusedIndex)
  }
}
