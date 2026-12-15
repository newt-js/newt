import type { Direction }                         from '@angular/cdk/bidi'
import { Directionality }                         from '@angular/cdk/bidi'
import type { ConnectedPosition }                 from '@angular/cdk/overlay'
import type { FlexibleConnectedPositionStrategy } from '@angular/cdk/overlay'
import { Overlay }                                from '@angular/cdk/overlay'
import { OverlayPositionBuilder }                 from '@angular/cdk/overlay'
import type { OverlayRef }                        from '@angular/cdk/overlay'
import { TemplatePortal }                         from '@angular/cdk/portal'
import { isPlatformBrowser }                      from '@angular/common'
import { ChangeDetectionStrategy }                from '@angular/core'
import { Component }                              from '@angular/core'
import { DOCUMENT }                               from '@angular/core'
import { DestroyRef }                             from '@angular/core'
import { Directive }                              from '@angular/core'
import { ElementRef }                             from '@angular/core'
import type { OnDestroy }                         from '@angular/core'
import type { OnInit }                            from '@angular/core'
import { PLATFORM_ID }                            from '@angular/core'
import { Renderer2 }                              from '@angular/core'
import { RendererStyleFlags2 }                    from '@angular/core'
import type { TemplateRef }                       from '@angular/core'
import { ViewContainerRef }                       from '@angular/core'
import { ViewEncapsulation }                      from '@angular/core'
import { computed }                               from '@angular/core'
import { contentChild }                           from '@angular/core'
import { inject }                                 from '@angular/core'
import { input }                                  from '@angular/core'
import { numberAttribute }                        from '@angular/core'
import { output }                                 from '@angular/core'
import { signal }                                 from '@angular/core'
import { viewChild }                              from '@angular/core'
import { takeUntilDestroyed }                     from '@angular/core/rxjs-interop'
import { toObservable }                           from '@angular/core/rxjs-interop'
import type { ClassValue }                        from 'clsx'
import type { Subscription }                      from 'rxjs'
import { filter }                                 from 'rxjs'
// --------------------------------------------------------
import { UiId }                                   from '../../core'
import { mergeClasses }                           from '../../utils/merge-classes'
import { popoverDescriptionVariants }             from './popover.variants'
import { popoverHeaderVariants }                  from './popover.variants'
import { popoverTitleVariants }                   from './popover.variants'
import { popoverVariants }                        from './popover.variants'

export type UiPopoverTrigger = 'click' | 'hover' | null
export type UiPopoverPlacement = 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end'
export type UiPopoverAlign = 'start' | 'center' | 'end'
/** What the trigger announces it opens; `dialog` unless the content is a menu. */
export type UiPopoverHasPopup = 'dialog' | 'menu' | 'listbox' | 'tree' | 'grid'

/**
 * Kept in sync with the `duration-100` utility of `popoverVariants`. The exit animation runs for this long
 * before the overlay is detached, so tests must advance timers by this exact amount.
 */
export const UI_POPOVER_ANIMATION_DURATION = 100

const CONTENT_SELECTOR = '[data-slot="popover-content"]'

const FALLBACK_PLACEMENTS: Record<UiPopoverPlacement, UiPopoverPlacement[]> = {
  top: ['bottom', 'right', 'left'],
  bottom: ['top', 'right', 'left'],
  left: ['right', 'bottom', 'top'],
  right: ['left', 'bottom', 'top'],
  'inline-start': ['inline-end', 'bottom', 'top'],
  'inline-end': ['inline-start', 'bottom', 'top'],
}

const ALIGN_TO_VERTICAL = { start: 'top', center: 'center', end: 'bottom' } as const
const ALIGN_TO_ORIGIN_Y = { start: 'top', center: 'center', end: 'bottom' } as const

function isVerticalPlacement(placement: UiPopoverPlacement): boolean {
  return placement === 'top' || placement === 'bottom'
}

function isInlinePlacement(placement: UiPopoverPlacement): boolean {
  return placement === 'inline-start' || placement === 'inline-end'
}

/** Whether the panel ends up on the physical left of the trigger (`left`/`right` are physical, `inline-*` use dir). */
function isPhysicalLeft(placement: UiPopoverPlacement, rtl: boolean): boolean {
  if (placement === 'left') return true
  if (placement === 'right') return false
  return (placement === 'inline-start') !== rtl
}

function buildPosition(
  placement: UiPopoverPlacement,
  align: UiPopoverAlign,
  sideOffset: number,
  alignOffset: number,
  rtl: boolean,
): ConnectedPosition {
  if (isVerticalPlacement(placement)) {
    const isTop = placement === 'top'
    return {
      originX: align,
      originY: isTop ? 'top' : 'bottom',
      overlayX: align,
      overlayY: isTop ? 'bottom' : 'top',
      // `align` start/end are logical (CDK flips them in RTL); the offset is physical, so it is mirrored.
      offsetX: rtl ? -alignOffset : alignOffset,
      offsetY: isTop ? -sideOffset : sideOffset,
    }
  }

  const onLeft = isPhysicalLeft(placement, rtl)
  // CDK `start`/`end` follow the overlay direction, so a physical side must be swapped in RTL.
  const isStart = onLeft !== rtl
  const verticalAlign = ALIGN_TO_VERTICAL[align]
  return {
    originX: isStart ? 'start' : 'end',
    originY: verticalAlign,
    overlayX: isStart ? 'end' : 'start',
    overlayY: verticalAlign,
    offsetX: onLeft ? -sideOffset : sideOffset,
    offsetY: alignOffset,
  }
}

function transformOriginFor(side: UiPopoverPlacement, align: UiPopoverAlign, rtl: boolean): string {
  // `align` is logical on the horizontal axis: start is the physical right in RTL.
  const originX = align === 'center' ? 'center' : (align === 'start') !== rtl ? 'left' : 'right'
  switch (side) {
    case 'top':
      return `${originX} bottom`
    case 'bottom':
      return `${originX} top`
    default:
      return `${isPhysicalLeft(side, rtl) ? 'right' : 'left'} ${ALIGN_TO_ORIGIN_Y[align]}`
  }
}

@Directive({
  selector: '[uiPopover]',
  host: {
    'data-slot': 'popover-trigger',
    '[attr.aria-haspopup]': 'hasPopup()',
    '[attr.aria-expanded]': 'isVisible()',
    '[attr.aria-controls]': 'contentId()',
  },
  exportAs: 'uiPopover',
})
export class UiPopover implements OnInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef)
  private readonly document = inject(DOCUMENT)
  private readonly overlay = inject(Overlay)
  private readonly overlayPositionBuilder = inject(OverlayPositionBuilder)
  private readonly elementRef = inject(ElementRef)
  private readonly renderer = inject(Renderer2)
  private readonly viewContainerRef = inject(ViewContainerRef)
  private readonly platformId = inject(PLATFORM_ID)
  // Optional: the direction of the trigger, which is where the overlay content takes its `dir` from.
  private readonly directionality = inject(Directionality, { optional: true })

  private overlayRef?: OverlayRef
  private positionStrategy?: FlexibleConnectedPositionStrategy
  private overlayRefSubscription?: Subscription
  private listeners: (() => void)[] = []
  private animationListener?: () => void
  private detachTimer?: ReturnType<typeof setTimeout>

  readonly trigger = input<UiPopoverTrigger>('click')
  readonly content = input.required<TemplateRef<unknown>>()
  readonly placement = input<UiPopoverPlacement>('bottom')
  readonly align = input<UiPopoverAlign>('center')
  readonly sideOffset = input(4, { transform: numberAttribute })
  readonly alignOffset = input(0, { transform: numberAttribute })
  readonly origin = input<ElementRef>()
  readonly hasPopup = input<UiPopoverHasPopup>('dialog')
  readonly visible = input<boolean>(false)
  readonly overlayClickable = input<boolean>(true)
  readonly visibleChange = output<boolean>()

  protected readonly isVisible = signal(false)
  protected readonly contentId = signal<string | null>(null)

  /** The element the panel is positioned against: `origin` when given, otherwise the trigger. */
  get nativeElement() {
    return this.origin()?.nativeElement ?? this.triggerElement
  }

  /** The element that owns the listeners, the ARIA state and the focus restore. Never replaced by `origin`. */
  private get triggerElement(): HTMLElement {
    return this.elementRef.nativeElement
  }

  constructor() {
    toObservable(this.visible)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(visible => {
        const currentlyVisible = this.isVisible()
        if (visible && !currentlyVisible) {
          this.show()
        } else if (!visible && currentlyVisible) {
          this.hide()
        }
      })

    // The direction changed while the panel is open (a `[dir]` switch): close it, it reopens with the new direction.
    this.directionality?.change.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.overlayRef?.setDirection(this.direction())
      if (this.isVisible()) {
        this.hide()
      }
    })

    toObservable(this.trigger)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(trigger => {
        if (this.listeners.length) {
          this.unlistenAll()
        }
        this.setupTriggers()
        this.overlayRefSubscription?.unsubscribe()
        this.overlayRefSubscription = undefined
        if (trigger === 'click') {
          this.subscribeToOverlayRef()
        }
      })
  }

  ngOnInit() {
    this.createOverlay()
  }

  ngOnDestroy() {
    this.unlistenAll()
    this.cancelPendingDetach()
    this.overlayRefSubscription?.unsubscribe()
    this.overlayRef?.dispose()
  }

  show() {
    if (this.isVisible()) {
      return
    }

    if (!this.overlayRef) {
      this.createOverlay()
    }

    const reopening = this.overlayRef?.hasAttached() ?? false
    if (reopening) {
      // The exit animation is still running: reuse the attached portal instead of creating a second one.
      this.cancelPendingDetach()
    }

    this.overlayRef?.setDirection(this.direction())
    this.positionStrategy?.withPositions(this.getPositions())

    if (reopening) {
      this.overlayRef?.updatePosition()
    } else {
      this.overlayRef?.attach(new TemplatePortal(this.content(), this.viewContainerRef))
    }

    this.isVisible.set(true)
    this.applyOpenState()
    this.visibleChange.emit(true)
  }

  hide() {
    this.close(this.isFocusWithinOverlay())
  }

  toggle() {
    if (this.isVisible()) {
      this.hide()
    } else {
      this.show()
    }
  }

  private close(restoreFocus: boolean) {
    if (!this.isVisible()) {
      return
    }

    const content = this.contentElement()
    if (content) {
      this.renderer.removeAttribute(content, 'data-open')
      this.renderer.setAttribute(content, 'data-closed', '')
    }

    this.isVisible.set(false)
    this.contentId.set(null)

    if (restoreFocus) {
      this.triggerElement?.focus?.()
    }

    this.scheduleDetach(content)
    this.visibleChange.emit(false)
  }

  private createOverlay() {
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    const positionStrategy = this.overlayPositionBuilder
      .flexibleConnectedTo(this.nativeElement)
      .withPositions(this.getPositions())
      .withPush(false)
      .withFlexibleDimensions(false)
      .withViewportMargin(8)

    this.positionStrategy = positionStrategy

    this.overlayRef = this.overlay.create({
      positionStrategy,
      direction: this.direction(),
      hasBackdrop: false,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
    })

    // Its own stacking context, above the page.
    this.overlayRef.addPanelClass(['isolate', 'z-50'])

    positionStrategy.positionChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(change => this.applyPosition(change.connectionPair))

    this.overlayRef
      .keydownEvents()
      .pipe(
        filter(event => event.key === 'Escape' && this.isVisible()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(event => {
        event.preventDefault()
        event.stopPropagation()
        this.close(true)
      })
  }

  private subscribeToOverlayRef(): void {
    if (
      this.overlayClickable() &&
      this.trigger() === 'click' &&
      isPlatformBrowser(this.platformId) &&
      this.overlayRef
    ) {
      this.overlayRefSubscription = this.overlayRef
        .outsidePointerEvents()
        .pipe(filter(event => !this.triggerElement.contains(event.target as Node)))
        .subscribe(() => this.hide())
    }
  }

  private setupTriggers() {
    const trigger = this.trigger()
    if (!trigger) {
      return
    }

    if (trigger === 'click') {
      this.listeners.push(this.renderer.listen(this.triggerElement, 'click.stop', () => this.toggle()))
    } else if (trigger === 'hover') {
      this.listeners.push(this.renderer.listen(this.triggerElement, 'mouseenter', () => this.show()))

      this.listeners.push(this.renderer.listen(this.triggerElement, 'mouseleave', () => this.hide()))
    }
  }

  private unlistenAll(): void {
    for (const listener of this.listeners) {
      listener()
    }
    this.listeners = []
  }

  private direction(): Direction {
    return this.directionality?.value ?? 'ltr'
  }

  private getPositions(): ConnectedPosition[] {
    const placement = this.placement()
    const align = this.align()
    const sideOffset = this.sideOffset()
    const alignOffset = this.alignOffset()

    return [placement, ...FALLBACK_PLACEMENTS[placement]].map(fallback =>
      buildPosition(fallback, align, sideOffset, alignOffset, this.direction() === 'rtl'),
    )
  }

  /**
   * The template portal is attached straight into the overlay pane, so the styled content element is looked up by
   * its slot. Falls back to the pane itself when the consumer does not use `ui-popover-content`.
   */
  private contentElement(): HTMLElement | null {
    const pane = this.overlayRef?.overlayElement
    if (!pane) {
      return null
    }
    return pane.querySelector<HTMLElement>(CONTENT_SELECTOR) ?? pane
  }

  private applyOpenState(): void {
    const content = this.contentElement()
    if (!content) {
      return
    }

    this.renderer.removeAttribute(content, 'data-closed')
    this.renderer.setAttribute(content, 'data-open', '')

    if (!content.hasAttribute('data-side')) {
      const [primary] = this.getPositions()
      this.applyPosition(primary)
    }

    this.contentId.set(content.getAttribute('id'))
  }

  private applyPosition(position: ConnectedPosition): void {
    const content = this.contentElement()
    if (!content) {
      return
    }

    const side = this.resolveSide(position)
    const align = this.resolveAlign(position, side)

    this.renderer.setAttribute(content, 'data-side', side)
    this.renderer.setAttribute(content, 'data-align', align)
    this.renderer.setStyle(
      content,
      '--transform-origin',
      transformOriginFor(side, align, this.direction() === 'rtl'),
      RendererStyleFlags2.DashCase,
    )
  }

  private resolveSide(position: ConnectedPosition): UiPopoverPlacement {
    const inline = isInlinePlacement(this.placement())

    if (position.originY === 'top' && position.overlayY === 'bottom') {
      return 'top'
    }
    if (position.originY === 'bottom' && position.overlayY === 'top') {
      return 'bottom'
    }
    // CDK start/end follow the overlay direction; `left`/`right` are physical, so swap them in RTL.
    const cdkStart = position.originX === 'start' && position.overlayX === 'end'
    if (inline) {
      return cdkStart ? 'inline-start' : 'inline-end'
    }
    return cdkStart !== (this.direction() === 'rtl') ? 'left' : 'right'
  }

  private resolveAlign(position: ConnectedPosition, side: UiPopoverPlacement): UiPopoverAlign {
    if (isVerticalPlacement(side)) {
      return position.overlayX
    }
    if (position.overlayY === 'top') {
      return 'start'
    }
    if (position.overlayY === 'bottom') {
      return 'end'
    }
    return 'center'
  }

  private isFocusWithinOverlay(): boolean {
    const pane = this.overlayRef?.overlayElement
    const active = this.document.activeElement
    return !!pane && !!active && pane.contains(active)
  }

  private scheduleDetach(content: HTMLElement | null): void {
    this.cancelPendingDetach()

    if (!this.overlayRef?.hasAttached()) {
      return
    }

    if (!content || this.prefersReducedMotion()) {
      this.overlayRef.detach()
      return
    }

    this.animationListener = this.renderer.listen(content, 'animationend', (event: AnimationEvent) => {
      if (event.target === content) {
        this.detachNow()
      }
    })

    // happy-dom never fires `animationend`, so the timer is the only guaranteed path in tests.
    this.detachTimer = setTimeout(() => this.detachNow(), UI_POPOVER_ANIMATION_DURATION)
  }

  private detachNow(): void {
    this.cancelPendingDetach()
    this.overlayRef?.detach()
  }

  private cancelPendingDetach(): void {
    if (this.detachTimer !== undefined) {
      clearTimeout(this.detachTimer)
      this.detachTimer = undefined
    }
    this.animationListener?.()
    this.animationListener = undefined
  }

  private prefersReducedMotion(): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return true
    }
    return this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  }
}

@Component({
  selector: 'ui-popover-title, [ui-popover-title]',
  imports: [UiId],
  template: `
    <ng-container uiId="popover-title" #uniqueId="uiId" />
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'popover-title',
    '[attr.id]': 'id()',
    '[class]': 'classes()',
  },
  exportAs: 'uiPopoverTitle',
})
export class UiPopoverTitle {
  readonly class = input<ClassValue>('')

  private readonly uniqueId = viewChild<UiId>('uniqueId')

  readonly id = computed(() => this.uniqueId()?.id() ?? null)

  protected readonly classes = computed(() => mergeClasses(popoverTitleVariants(), this.class()))
}

@Component({
  selector: 'ui-popover-description, [ui-popover-description]',
  imports: [UiId],
  template: `
    <ng-container uiId="popover-description" #uniqueId="uiId" />
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'popover-description',
    '[attr.id]': 'id()',
    '[class]': 'classes()',
  },
  exportAs: 'uiPopoverDescription',
})
export class UiPopoverDescription {
  readonly class = input<ClassValue>('')

  private readonly uniqueId = viewChild<UiId>('uniqueId')

  readonly id = computed(() => this.uniqueId()?.id() ?? null)

  protected readonly classes = computed(() => mergeClasses(popoverDescriptionVariants(), this.class()))
}

@Component({
  selector: 'ui-popover-header, [ui-popover-header]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'popover-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiPopoverHeader',
})
export class UiPopoverHeader {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(popoverHeaderVariants(), this.class()))
}

@Component({
  selector: 'ui-popover-content, [ui-popover-content]',
  imports: [UiId],
  template: `
    <ng-container uiId="popover" #uniqueId="uiId" />
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'popover-content',
    role: 'dialog',
    '[attr.id]': 'id()',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.aria-describedby]': 'describedBy()',
    '[class]': 'classes()',
  },
  exportAs: 'uiPopoverContent',
})
export class UiPopoverContent {
  readonly class = input<ClassValue>('')

  private readonly uniqueId = viewChild<UiId>('uniqueId')
  private readonly title = contentChild(UiPopoverTitle)
  private readonly description = contentChild(UiPopoverDescription)

  readonly id = computed(() => this.uniqueId()?.id() ?? null)

  protected readonly labelledBy = computed(() => this.title()?.id() ?? null)
  protected readonly describedBy = computed(() => this.description()?.id() ?? null)

  protected readonly classes = computed(() => mergeClasses(popoverVariants(), this.class()))
}
