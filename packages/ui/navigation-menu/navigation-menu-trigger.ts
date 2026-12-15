import { Directionality }                    from '@angular/cdk/bidi'
import type { BooleanInput }                 from '@angular/cdk/coercion'
import { CdkMenuTrigger }                    from '@angular/cdk/menu'
import { isPlatformBrowser }                 from '@angular/common'
import { DOCUMENT }                          from '@angular/core'
import { Directive }                         from '@angular/core'
import { ElementRef }                        from '@angular/core'
import { Injector }                          from '@angular/core'
import type { OnDestroy }                    from '@angular/core'
import type { OnInit }                       from '@angular/core'
import { PLATFORM_ID }                       from '@angular/core'
import type { TemplateRef }                  from '@angular/core'
import { ViewContainerRef }                  from '@angular/core'
import { afterNextRender }                   from '@angular/core'
import { booleanAttribute }                  from '@angular/core'
import { computed }                          from '@angular/core'
import { effect }                            from '@angular/core'
import { inject }                            from '@angular/core'
import { input }                             from '@angular/core'
import { numberAttribute }                   from '@angular/core'
import { signal }                            from '@angular/core'
import { untracked }                         from '@angular/core'
import { mergeClasses }                      from '@newt-js/ui/core'
import { NgIcon }                            from '@ng-icons/core'
import { provideIcons }                      from '@ng-icons/core'
import { lucideChevronDown }                 from '@ng-icons/lucide'
import type { ClassValue }                   from 'clsx'
// --------------------------------------------------------
import { UiNavigationMenuManagerService }    from './navigation-menu-manager.service'
import type { UiNavigationMenuSide }         from './navigation-menu-positions'
import { getNavigationMenuPositions }        from './navigation-menu-positions'
import { UiNavigationMenuService }           from './navigation-menu.service'
import type { UiNavigationMenuAlign }        from './navigation-menu.variants'
import { navigationMenuTriggerIconVariants } from './navigation-menu.variants'
import { navigationMenuTriggerVariants }     from './navigation-menu.variants'

export type UiNavigationMenuTriggerMode = 'click' | 'hover'

/**
 * Inside a `<ui-navigation-menu>` with `viewport` on, hands its content to the shared viewport. Standalone, or with
 * `[viewport]="false"`, the CDK opens a popup anchored to the trigger, placed by `side` and `align`.
 */
// `CdkMenuTrigger` is applied in both modes; in the viewport one it stays inert, as `open()` does nothing while
// `menuTemplateRef` is null.
@Directive({
  selector: '[uiNavigationMenuTrigger]',
  providers: [provideIcons({ lucideChevronDown })],
  host: {
    role: 'button',
    'data-slot': 'navigation-menu-trigger',
    '[class]': 'classes()',
    '[attr.tabindex]': "'0'",
    '[attr.aria-haspopup]': "'menu'",
    '[attr.aria-expanded]': 'isOpen()',
    '[attr.data-state]': "isOpen() ? 'open' : 'closed'",
    '[attr.data-disabled]': "disabled() ? '' : undefined",
    '[attr.disabled]': 'disabled() ? "" : null',
    '[style.cursor]': "'pointer'",
    '(click)': 'onClick($event)',
    '(keydown)': 'onKeydown($event)',
  },
  hostDirectives: [CdkMenuTrigger],
  exportAs: 'uiNavigationMenuTrigger',
})
export class UiNavigationMenuTrigger implements OnInit, OnDestroy {
  // A bound `[uiNavigationMenuTrigger]` leaves no attribute behind: the slot finds a trigger.
  private static readonly TRIGGER_SELECTOR = '[data-slot="navigation-menu-trigger"]'

  protected readonly cdkTrigger = inject(CdkMenuTrigger, { host: true })
  private readonly document = inject(DOCUMENT)
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly menuManager = inject(UiNavigationMenuManagerService)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly viewContainerRef = inject(ViewContainerRef)
  private readonly injector = inject(Injector)
  private readonly directionality = inject(Directionality, { optional: true })
  // Absent outside a `<ui-navigation-menu>`, which forces overlay mode.
  private readonly service = inject(UiNavigationMenuService, { optional: true })

  private closeTimeout: ReturnType<typeof setTimeout> | null = null
  // Opened by the pointer entering the trigger, and no click has confirmed it yet.
  private openedByHover = false
  private readonly cleanupFunctions: Array<() => void> = []
  private index = -1
  // Mirrors the CDK's `isOpen()`, a plain method and so not reactive.
  private readonly overlayOpen = signal(false)

  readonly uiNavigationMenuTrigger = input.required<TemplateRef<void>>()
  readonly disabled = input<boolean, BooleanInput>(false, { transform: booleanAttribute })
  readonly trigger = input<UiNavigationMenuTriggerMode>()
  /** How long the popup stays after the pointer leaves, in ms. */
  readonly closeDelay = input(100, { transform: numberAttribute })
  readonly side = input<UiNavigationMenuSide>('bottom')
  readonly align = input<UiNavigationMenuAlign>('start')
  readonly showChevron = input<boolean | undefined, BooleanInput | undefined>(undefined, {
    transform: value => (value === undefined ? undefined : booleanAttribute(value)),
  })

  readonly class = input<ClassValue>('')

  private readonly isViewportMode = computed(() => this.service?.viewport() ?? false)

  // Styled, and with a chevron, only inside a root; standalone it takes only `class`.
  protected readonly classes = computed(() =>
    this.service ? mergeClasses(navigationMenuTriggerVariants(), this.class()) : mergeClasses(this.class()),
  )

  protected readonly isOpen = computed(() =>
    this.isViewportMode() ? (this.service?.isActive(this.index) ?? false) : this.overlayOpen(),
  )

  private readonly menuPositions = computed(() =>
    getNavigationMenuPositions(this.side(), this.align(), (this.directionality?.valueSignal() ?? 'ltr') === 'rtl'),
  )

  constructor() {
    effect(() => {
      const positions = this.menuPositions()
      untracked(() => {
        this.cdkTrigger.menuPosition = positions
      })
    })

    // With no template the CDK trigger cannot open: this is what keeps it inert in viewport mode.
    effect(() => {
      const template = this.uiNavigationMenuTrigger()
      const viewportMode = this.isViewportMode()
      untracked(() => {
        this.cdkTrigger.menuTemplateRef = viewportMode ? null : template
      })
    })

    effect(() => {
      const template = this.uiNavigationMenuTrigger()
      if (!this.isViewportMode() || !this.service?.isActive(this.index)) {
        return
      }

      untracked(() => this.openInViewport(template))
    })
  }

  ngOnInit(): void {
    this.index = this.service?.registerTrigger() ?? -1

    this.trackOverlayState()

    if (this.shouldRenderChevron() && isPlatformBrowser(this.platformId)) {
      // After hydration: rendered on the server, the `<ng-icon>` the template does not declare makes hydration give
      // up on the subtree, leaving `uiNavigationMenuTrigger` unset (NG0950). The platform check stays because
      // Analog's SSR renderer runs `afterNextRender` on the server too.
      afterNextRender(() => this.renderChevron(), { injector: this.injector })
    }

    if (this.resolvedTrigger() === 'hover' && !this.isMobileDevice()) {
      this.initializeHoverBehavior()
    }
  }

  ngOnDestroy(): void {
    this.cancelScheduledClose()
    this.menuManager.unregisterHoverMenu(this)
    this.service?.close(this.index)
    this.cleanupFunctions.forEach(cleanup => cleanup())
    this.cleanupFunctions.length = 0
  }

  close(): void {
    this.cancelScheduledClose()
    this.openedByHover = false

    if (this.isViewportMode()) {
      this.service?.close(this.index)
      return
    }

    this.cdkTrigger.close()
  }

  open(): void {
    if (this.disabled()) {
      return
    }

    if (this.isViewportMode()) {
      this.openInViewport(this.uiNavigationMenuTrigger())
      return
    }

    this.cdkTrigger.open()
  }

  // Hover inside a root, click standalone.
  private resolvedTrigger(): UiNavigationMenuTriggerMode {
    return this.trigger() ?? (this.service ? 'hover' : 'click')
  }

  private shouldRenderChevron(): boolean {
    return this.showChevron() ?? !!this.service
  }

  private openInViewport(template: TemplateRef<void>): void {
    this.service?.open({ index: this.index, template, element: this.elementRef.nativeElement })
  }

  protected onClick(event: Event): void {
    if (this.disabled()) {
      event.preventDefault()
      event.stopPropagation()
      return
    }

    if (!this.isViewportMode()) {
      return
    }

    event.preventDefault()

    // A click that follows the hover which opened the menu confirms it instead of closing it.
    if (this.openedByHover && this.service?.isActive(this.index)) {
      this.openedByHover = false
      return
    }

    this.toggle()
  }

  private toggle(): void {
    if (this.service?.isActive(this.index)) {
      this.close()
      return
    }

    this.open()
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.isViewportMode() || this.disabled()) {
      return
    }

    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault()
        this.toggle()
        break
      case 'ArrowDown':
        event.preventDefault()
        this.open()
        this.focusFirstLink()
        break
      case 'Escape':
        if (!this.service?.isActive(this.index)) {
          return
        }
        event.preventDefault()
        this.close()
        this.elementRef.nativeElement.focus({ preventScroll: true })
        break
    }
  }

  private focusFirstLink(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    // Waits for the viewport to render the template.
    afterNextRender(
      () => {
        const link = this.document.querySelector<HTMLElement>(
          '[data-slot="navigation-menu-viewport"] [ui-navigation-menu-link]',
        )
        link?.focus({ preventScroll: true })
      },
      { injector: this.injector },
    )
  }

  // A directive has no template, so the chevron is created here and moved into the host. Browser only: see `ngOnInit`.
  private renderChevron(): void {
    // The injector is explicit so NgIcon finds the icon in this directive's `provideIcons`.
    const iconRef = this.viewContainerRef.createComponent(NgIcon, { injector: this.injector })
    iconRef.setInput('name', 'lucideChevronDown')

    // `class` is a host attribute on NgIcon, not an input.
    const icon = iconRef.location.nativeElement as HTMLElement
    icon.className = navigationMenuTriggerIconVariants()
    icon.setAttribute('aria-hidden', 'true')
    this.elementRef.nativeElement.appendChild(icon)

    this.cleanupFunctions.push(() => iconRef.destroy())
  }

  private initializeHoverBehavior(): void {
    this.setupTriggerListeners()

    // Whatever the mode: the root sets `viewport` in an effect that has not run yet. In viewport mode the CDK trigger
    // never emits `opened`, so this does nothing there.
    this.setupMenuOpenListener()
  }

  private setupTriggerListeners(): void {
    const element = this.elementRef.nativeElement

    this.addEventListenerWithCleanup(element, 'mouseenter', () => {
      if (this.disabled()) {
        return
      }

      if (this.isViewportMode()) {
        this.openedByHover = !this.service?.isActive(this.index)
        this.service?.open({
          index: this.index,
          template: this.uiNavigationMenuTrigger(),
          element,
        })
        return
      }

      // No focus: `focus:bg-muted` and the focus ring would stay behind once the pointer moves away.
      this.cancelScheduledClose()
      this.menuManager.registerHoverMenu(this)
      this.cdkTrigger.open()
    })

    this.addEventListenerWithCleanup(element, 'mouseleave', event => this.scheduleCloseIfNeeded(event as MouseEvent))
  }

  private trackOverlayState(): void {
    const openSubscription = this.cdkTrigger.opened.subscribe(() => this.overlayOpen.set(true))
    const closeSubscription = this.cdkTrigger.closed.subscribe(() => {
      // Closed by another trigger: a close still pending here is moot.
      this.cancelScheduledClose()
      this.overlayOpen.set(false)
      this.returnFocusFromMenu()
    })

    this.cleanupFunctions.push(
      () => openSubscription.unsubscribe(),
      () => closeSubscription.unsubscribe(),
    )
  }

  // The CDK hands the focus to the trigger that owns the shared menu stack, the wrong one when a bar has several.
  // Skipped when the focus is not in the popup: closing on hover-out must not pull it in.
  private returnFocusFromMenu(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    const menu = this.menuElement
    const focused = this.document.activeElement

    if (!menu || !focused || !menu.contains(focused)) {
      return
    }

    // Deferred: the CDK moves the focus itself while tearing the overlay down.
    setTimeout(() => this.elementRef.nativeElement.focus({ preventScroll: true }))
  }

  private setupMenuOpenListener(): void {
    const openSubscription = this.cdkTrigger.opened.subscribe(() => {
      // The CDK registers the child menu only once change detection has run.
      afterNextRender({ read: () => this.setupMenuContentListeners() }, { injector: this.injector })
    })

    const closeSubscription = this.cdkTrigger.closed.subscribe(() => {
      this.menuManager.unregisterHoverMenu(this)
    })

    this.cleanupFunctions.push(
      () => openSubscription.unsubscribe(),
      () => closeSubscription.unsubscribe(),
    )
  }

  // Asked of the CDK trigger, not the document, which would also match other bars' popups and the shared viewport.
  private get menuElement(): HTMLElement | null {
    return this.cdkTrigger.getMenu()?.nativeElement ?? null
  }

  private setupMenuContentListeners(): void {
    const menuContent = this.menuElement
    if (!menuContent) {
      return
    }

    this.addEventListenerWithCleanup(menuContent, 'mouseenter', () => this.cancelScheduledClose())
    this.addEventListenerWithCleanup(menuContent, 'mouseleave', event =>
      this.scheduleCloseIfNeeded(event as MouseEvent),
    )
  }

  private cancelScheduledClose(): void {
    if (this.closeTimeout) {
      clearTimeout(this.closeTimeout)
      this.closeTimeout = null
    }
  }

  private scheduleCloseIfNeeded(event: MouseEvent): void {
    if (this.isViewportMode()) {
      // Moving onto the viewport cancels the close.
      this.service?.scheduleClose(this.index)
      return
    }

    if (this.shouldKeepMenuOpen(event.relatedTarget as Element)) {
      return
    }

    this.scheduleMenuClose()
  }

  private shouldKeepMenuOpen(relatedTarget: Element | null): boolean {
    if (!relatedTarget) {
      return false
    }

    const isMovingToTrigger = this.elementRef.nativeElement.contains(relatedTarget)
    const isMovingToMenu = this.menuElement?.contains(relatedTarget) ?? false
    const isMovingToOtherTrigger =
      relatedTarget.matches(UiNavigationMenuTrigger.TRIGGER_SELECTOR) &&
      !this.elementRef.nativeElement.contains(relatedTarget)

    if (isMovingToOtherTrigger) {
      return false
    }

    return isMovingToTrigger || isMovingToMenu
  }

  private scheduleMenuClose(): void {
    this.closeTimeout = setTimeout(() => {
      this.closeTimeout = null
      // The CDK's close() closes the sibling triggers too: called from a closed trigger, it would shut the menu the
      // pointer just opened.
      if (this.cdkTrigger.isOpen()) this.cdkTrigger.close()
    }, this.closeDelay())
  }

  private addEventListenerWithCleanup(
    element: Element,
    eventType: string,
    handler: (event: MouseEvent | Event) => void,
    options?: AddEventListenerOptions,
  ): void {
    if (isPlatformBrowser(this.platformId)) {
      element.addEventListener(eventType, handler, options)
      this.cleanupFunctions.push(() => element.removeEventListener(eventType, handler, options))
    }
  }

  private isMobileDevice(): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return false
    }

    const window = this.document.defaultView
    if (!window) {
      return false
    }

    const { navigator } = window
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0

    const mobileRegex = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i
    const isMobileUA = mobileRegex.test(navigator.userAgent)

    const isSmallScreen = window.innerWidth <= 768

    return hasTouch && (isMobileUA || isSmallScreen)
  }
}
