import { Directionality }             from '@angular/cdk/bidi'
import { Overlay }                    from '@angular/cdk/overlay'
import { OverlayPositionBuilder }     from '@angular/cdk/overlay'
import type { OverlayRef }            from '@angular/cdk/overlay'
import { TemplatePortal }             from '@angular/cdk/portal'
import { isPlatformBrowser }          from '@angular/common'
import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { DestroyRef }                 from '@angular/core'
import { ElementRef }                 from '@angular/core'
import type { OnDestroy }             from '@angular/core'
import { PLATFORM_ID }                from '@angular/core'
import { Renderer2 }                  from '@angular/core'
import type { TemplateRef }           from '@angular/core'
import { ViewContainerRef }           from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { effect }                     from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { signal }                     from '@angular/core'
import { viewChild }                  from '@angular/core'
import { takeUntilDestroyed }         from '@angular/core/rxjs-interop'
import { mergeClasses }               from '@newt-js/ui/core'
import { NgIcon }                     from '@ng-icons/core'
import { provideIcons }               from '@ng-icons/core'
import { lucideChevronRight }         from '@ng-icons/lucide'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { UiDropdownService }          from './dropdown.service'
import { dropdownSubContentVariants } from './dropdown.variants'
import { dropdownSubTriggerVariants } from './dropdown.variants'
import { bindMenuPointer }            from './menu-keyboard'
import { findMenuItemByChar }         from './menu-keyboard'
import { getMenuItems }               from './menu-keyboard'
import { highlightMenuItem }          from './menu-keyboard'
import { isTypeaheadKey }             from './menu-keyboard'
import { nextMenuIndex }              from './menu-keyboard'

// How long the pointer may sit between the trigger and the popup before the submenu closes.
const CLOSE_DELAY = 120

// Some DOM implementations, as in tests, throw on `:hover`.
function isHovered(element: HTMLElement): boolean {
  try {
    return element.matches(':hover')
  } catch {
    return false
  }
}

/** Renders nothing where it is declared: the sub-trigger opens its template in an overlay of its own. */
@Component({
  selector: 'ui-dropdown-menu-sub-content, [ui-dropdown-menu-sub-content]',
  template: `
    <ng-template #contentTemplate>
      <div
        [class]="contentClasses()"
        role="menu"
        data-slot="dropdown-menu-sub-content"
        data-state="open"
        tabindex="-1"
        aria-orientation="vertical"
      >
        <ng-content />
      </div>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[style.display]': '"none"',
  },
  exportAs: 'uiDropdownMenuSubContent',
})
export class UiDropdownMenuSubContent {
  readonly viewContainerRef = inject(ViewContainerRef)

  readonly contentTemplate = viewChild.required<TemplateRef<unknown>>('contentTemplate')

  readonly class = input<ClassValue>('')

  protected readonly contentClasses = computed(() => mergeClasses(dropdownSubContentVariants(), this.class()))
}

/**
 * A row that opens a nested menu to its side, on hover, click, `Enter`, `Space` or the inline-end arrow. The other
 * arrow and `Escape` close it and give the focus back to the row.
 */
@Component({
  selector: 'ui-dropdown-menu-sub-trigger, [uiDropdownMenuSubTrigger]',
  imports: [NgIcon],
  template: `
    <ng-content />
    <ng-icon name="lucideChevronRight" class="ms-auto size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronRight })],
  host: {
    '[class]': 'classes()',
    'data-slot': 'dropdown-menu-sub-trigger',
    role: 'menuitem',
    tabindex: '-1',
    'aria-haspopup': 'menu',
    '[attr.aria-expanded]': 'isOpen()',
    '[attr.data-state]': 'isOpen() ? "open" : "closed"',
    '[attr.data-disabled]': 'disabled() || null',
    '[attr.data-inset]': 'inset() || null',
    '[attr.aria-disabled]': 'disabled()',
    '(click)': 'onClick($event)',
    '(mouseenter)': 'onMouseEnter()',
    '(mouseleave)': 'scheduleClose($event)',
    '(keydown)': 'onKeydown($event)',
  },
  exportAs: 'uiDropdownMenuSubTrigger',
})
export class UiDropdownMenuSubTrigger implements OnDestroy {
  private readonly dropdownService = inject(UiDropdownService)
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly overlay = inject(Overlay)
  private readonly renderer = inject(Renderer2)
  private readonly overlayPositionBuilder = inject(OverlayPositionBuilder)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly viewContainerRef = inject(ViewContainerRef)
  private readonly destroyRef = inject(DestroyRef)
  // The submenu takes its `dir` from the row's.
  private readonly directionality = inject(Directionality, { optional: true })

  private overlayRef?: OverlayRef
  private closeTimeout?: ReturnType<typeof setTimeout>
  private readonly cleanups: Array<() => void> = []
  private focusedIndex = -1
  // The parent menu's generation at opening: another menu taking its place closes this one too.
  private openedIn = 0

  readonly uiDropdownMenuSubTrigger = input.required<UiDropdownMenuSubContent | TemplateRef<unknown>>()
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly inset = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  readonly isOpen = signal(false)

  protected readonly classes = computed(() =>
    mergeClasses(dropdownSubTriggerVariants({ inset: this.inset() }), this.class()),
  )

  constructor() {
    // Rows are projected content and outlive the overlay that shows them, so closing the parent never destroys this
    // trigger: following the parent's state is what keeps an open submenu from staying on screen.
    effect(() => {
      const parentIsOpen = this.dropdownService.isOpen()
      const generation = this.dropdownService.generation()
      if (!this.isOpen() || (parentIsOpen && generation === this.openedIn)) {
        return
      }

      this.close()
    })

    // A `[dir]` switch closes an open submenu: it reopens with the new direction.
    this.directionality?.change.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.close())
  }

  ngOnDestroy(): void {
    this.close()
    this.overlayRef?.dispose()
    this.overlayRef = undefined
  }

  open(focusFirstItem = false): void {
    if (this.disabled() || !isPlatformBrowser(this.platformId)) {
      return
    }

    this.cancelScheduledClose()

    if (this.isOpen()) {
      if (focusFirstItem) {
        this.focusItem(0)
      }
      return
    }

    const template = this.resolveTemplate()
    const viewContainerRef = this.resolveViewContainerRef()
    if (!template) {
      return
    }

    this.createOverlay()
    if (!this.overlayRef) {
      return
    }

    this.overlayRef.attach(new TemplatePortal(template, viewContainerRef))
    this.isOpen.set(true)
    this.openedIn = this.dropdownService.generation()
    this.focusedIndex = -1
    this.attachOverlayListeners()

    if (focusFirstItem) {
      setTimeout(() => this.focusItem(0))
    }
  }

  close(returnFocus = false): void {
    this.cancelScheduledClose()
    this.runCleanups()

    if (this.overlayRef?.hasAttached()) {
      this.overlayRef.detach()
    }

    this.isOpen.set(false)
    this.focusedIndex = -1

    const trigger = this.elementRef.nativeElement
    if (returnFocus) {
      trigger.focus()
    } else if (trigger.ownerDocument.activeElement === trigger && !isHovered(trigger)) {
      // The pointer left for somewhere else: the row must not stay lit.
      delete trigger.dataset['highlighted']
      trigger.closest<HTMLElement>('[role="menu"]')?.focus({ preventScroll: true })
    }
  }

  protected onClick(event: MouseEvent): void {
    event.preventDefault()
    event.stopPropagation()
    this.open()
  }

  protected onKeydown(event: KeyboardEvent): void {
    // The submenu opens on the inline-end side, so the arrow that opens it depends on the direction.
    if (event.key !== this.openKey() && event.key !== 'Enter' && event.key !== ' ') {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    this.open(true)
  }

  private isRtl(): boolean {
    return this.directionality?.value === 'rtl'
  }

  private openKey(): string {
    return this.isRtl() ? 'ArrowLeft' : 'ArrowRight'
  }

  private closeKey(): string {
    return this.isRtl() ? 'ArrowRight' : 'ArrowLeft'
  }

  protected onMouseEnter(): void {
    // The parent's roving focus follows the pointer.
    this.elementRef.nativeElement.focus()
    this.open()
  }

  protected scheduleClose(event?: MouseEvent): void {
    if (this.isMovingInsideSubmenu(event)) {
      return
    }

    this.cancelScheduledClose()
    this.closeTimeout = setTimeout(() => this.close(), CLOSE_DELAY)
  }

  private isMovingInsideSubmenu(event?: MouseEvent): boolean {
    const target = event?.relatedTarget as Node | null
    if (!target) {
      return false
    }

    return (
      this.elementRef.nativeElement.contains(target) || (this.overlayRef?.overlayElement.contains(target) ?? false)
    )
  }

  private cancelScheduledClose(): void {
    if (this.closeTimeout) {
      clearTimeout(this.closeTimeout)
      this.closeTimeout = undefined
    }
  }

  private resolveTemplate(): TemplateRef<unknown> | undefined {
    const menu = this.uiDropdownMenuSubTrigger()
    return menu instanceof UiDropdownMenuSubContent ? menu.contentTemplate() : menu
  }

  private resolveViewContainerRef(): ViewContainerRef {
    const menu = this.uiDropdownMenuSubTrigger()
    return menu instanceof UiDropdownMenuSubContent ? menu.viewContainerRef : this.viewContainerRef
  }

  private createOverlay(): void {
    if (this.overlayRef) {
      return
    }

    const positionStrategy = this.overlayPositionBuilder
      .flexibleConnectedTo(this.elementRef)
      .withPositions([
        { originX: 'end', originY: 'top', overlayX: 'start', overlayY: 'top', offsetY: -4 },
        { originX: 'start', originY: 'top', overlayX: 'end', overlayY: 'top', offsetY: -4 },
        { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom', offsetY: 4 },
        { originX: 'start', originY: 'bottom', overlayX: 'end', overlayY: 'bottom', offsetY: 4 },
      ])
      .withFlexibleDimensions(false)
      .withPush(true)

    this.overlayRef = this.overlay.create({
      positionStrategy,
      direction: this.directionality?.value ?? 'ltr',
      hasBackdrop: false,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
    })

    // A submenu is of the same kind as its parent menu (see `UiDropdownOpenOptions.menu`).
    const menu = (this.elementRef.nativeElement as HTMLElement).closest('[data-menu]')?.getAttribute('data-menu')
    if (menu) {
      this.renderer.setAttribute(this.overlayRef.hostElement, 'data-menu', menu)
    }
  }

  // The popup's pane is outside this element's subtree, so the listeners that keep it open go on the pane.
  private attachOverlayListeners(): void {
    const pane = this.overlayRef?.overlayElement
    if (!pane) {
      return
    }

    const onEnter = () => this.cancelScheduledClose()
    const onLeave = (event: Event) => this.scheduleClose(event as MouseEvent)
    const onKeydown = (event: Event) => this.onSubmenuKeydown(event as KeyboardEvent)

    pane.addEventListener('mouseenter', onEnter)
    pane.addEventListener('mouseleave', onLeave)
    pane.addEventListener('keydown', onKeydown)

    const surface = pane.querySelector<HTMLElement>('[role="menu"]') ?? pane
    const unbindPointer = bindMenuPointer(surface, index => {
      if (index === -1) {
        this.focusedIndex = -1
      } else {
        this.focusItem(index)
      }
    })

    this.cleanups.push(
      () => pane.removeEventListener('mouseenter', onEnter),
      () => pane.removeEventListener('mouseleave', onLeave),
      () => pane.removeEventListener('keydown', onKeydown),
      unbindPointer,
    )
  }

  private onSubmenuKeydown(event: KeyboardEvent): void {
    const items = this.submenuItems()

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        this.focusItem(nextMenuIndex(items, this.focusedIndex, 1), items)
        return
      case 'ArrowUp':
        event.preventDefault()
        this.focusItem(nextMenuIndex(items, this.focusedIndex, -1), items)
        return
      case 'Home':
        event.preventDefault()
        this.focusItem(0, items)
        return
      case 'End':
        event.preventDefault()
        this.focusItem(items.length - 1, items)
        return
      case 'Enter':
      case ' ':
        event.preventDefault()
        items[this.focusedIndex]?.click()
        return
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        this.close(true)
        return
      case 'Tab':
        this.dropdownService.close()
        return
    }

    if (event.key === this.closeKey()) {
      event.preventDefault()
      event.stopPropagation()
      this.close(true)
      return
    }

    if (!isTypeaheadKey(event)) {
      return
    }

    const match = findMenuItemByChar(items, event.key, this.focusedIndex)
    if (match === -1) {
      return
    }

    event.preventDefault()
    this.focusItem(match, items)
  }

  private submenuItems(): HTMLElement[] {
    const pane = this.overlayRef?.overlayElement
    return pane ? getMenuItems(pane) : []
  }

  private focusItem(index: number, items = this.submenuItems()): void {
    if (index < 0 || index >= items.length) {
      return
    }

    this.focusedIndex = index
    highlightMenuItem(items, index)
  }

  private runCleanups(): void {
    this.cleanups.forEach(cleanup => cleanup())
    this.cleanups.length = 0
  }
}
