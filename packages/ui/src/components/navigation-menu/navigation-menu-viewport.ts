import { Directionality }                        from '@angular/cdk/bidi'
import { CdkConnectedOverlay }                   from '@angular/cdk/overlay'
import type { ConnectedPosition }                from '@angular/cdk/overlay'
import { Overlay }                               from '@angular/cdk/overlay'
import { NgTemplateOutlet }                      from '@angular/common'
import { isPlatformBrowser }                     from '@angular/common'
import { ChangeDetectionStrategy }               from '@angular/core'
import { Component }                             from '@angular/core'
import { DOCUMENT }                              from '@angular/core'
import { DestroyRef }                            from '@angular/core'
import { ElementRef }                            from '@angular/core'
import { Injector }                              from '@angular/core'
import { PLATFORM_ID }                           from '@angular/core'
import { ViewEncapsulation }                     from '@angular/core'
import { afterNextRender }                       from '@angular/core'
import { computed }                              from '@angular/core'
import { effect }                                from '@angular/core'
import { inject }                                from '@angular/core'
import { signal }                                from '@angular/core'
import { untracked }                             from '@angular/core'
import { viewChild }                             from '@angular/core'
// --------------------------------------------------------
import { mergeClasses }                          from '../../utils/merge-classes'
import { UiNavigationMenuService }               from './navigation-menu.service'
import type { UiNavigationMenuAlign }            from './navigation-menu.variants'
import { navigationMenuViewportVariants }        from './navigation-menu.variants'
import { navigationMenuViewportWrapperVariants } from './navigation-menu.variants'

const AUTO_SIZE = { width: 'auto', height: 'auto' } as const

// Kept between the popup and the window's edges.
const WINDOW_MARGIN = 8

// Anchored to the bar; the offset to the active trigger is applied inside the pane.
const OVERLAY_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
]

/**
 * The popup every trigger of a `<ui-navigation-menu>` shares: it renders the active trigger's template, takes its
 * size and slides under the trigger. It lives in an overlay because a bar often sits in a container that clips.
 */
@Component({
  selector: 'ui-navigation-menu-viewport',
  imports: [CdkConnectedOverlay, NgTemplateOutlet],
  template: `
    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin()"
      [cdkConnectedOverlayOpen]="isOpen()"
      [cdkConnectedOverlayPositions]="positions"
      [cdkConnectedOverlayScrollStrategy]="scrollStrategy"
      [cdkConnectedOverlayFlexibleDimensions]="false"
      [cdkConnectedOverlayPush]="false"
      (overlayKeydown)="onOverlayKeydown($event)"
    >
      <div
        [class]="wrapperClasses()"
        [style.translate]="offset()"
        (mouseenter)="onMouseEnter()"
        (mouseleave)="onMouseLeave()"
      >
        <div
          [class]="viewportClasses()"
          data-slot="navigation-menu-viewport"
          data-state="open"
          [style.--ui-navigation-menu-viewport-width]="size().width"
          [style.--ui-navigation-menu-viewport-height]="size().height"
        >
          <div #content class="w-max">
            <ng-container [ngTemplateOutlet]="template()!" />
          </div>
        </div>
      </div>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  // The popup lives in the overlay, so the host itself must not take part in the bar's layout.
  host: { class: 'contents' },
  exportAs: 'uiNavigationMenuViewport',
})
export class UiNavigationMenuViewport {
  private readonly destroyRef = inject(DestroyRef)
  private readonly directionality = inject(Directionality, { optional: true })
  private readonly document = inject(DOCUMENT)
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly injector = inject(Injector)
  private readonly overlay = inject(Overlay)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly service = inject(UiNavigationMenuService)

  private readonly content = viewChild<ElementRef<HTMLElement>>('content')
  private readonly measured = signal<{ width: string, height: string }>({ ...AUTO_SIZE })
  private readonly offsetX = signal(0)
  // Opening from closed would otherwise animate out of the previous item's size and position.
  private readonly instant = signal(false)

  private resizeObserver: ResizeObserver | null = null
  private observedContent: HTMLElement | null = null
  private wasOpen = false

  readonly align = signal<UiNavigationMenuAlign>('start')

  protected readonly positions = OVERLAY_POSITIONS
  protected readonly scrollStrategy = this.overlay.scrollStrategies.reposition()

  protected readonly template = this.service.activeTemplate
  protected readonly size = this.measured.asReadonly()
  protected readonly isOpen = computed(() => this.template() !== null)
  protected readonly offset = computed(() => `${this.offsetX()}px 0`)
  // The host only before the root registers itself, when nothing is open yet.
  protected readonly origin = computed(() => this.service.rootElement() ?? this.elementRef.nativeElement)

  protected readonly wrapperClasses = computed(() =>
    mergeClasses(navigationMenuViewportWrapperVariants(), this.instant() && 'transition-none'),
  )

  protected readonly viewportClasses = computed(() =>
    mergeClasses(navigationMenuViewportVariants(), this.instant() && 'transition-none'),
  )

  constructor() {
    this.destroyRef.onDestroy(() => this.disconnectObserver())
    this.watchWindowResize()

    effect(() => {
      const template = this.template()

      if (!template) {
        this.wasOpen = false
        return
      }

      const fresh = !this.wasOpen
      this.wasOpen = true
      untracked(() => this.scheduleMeasure(fresh))
    })

    effect(() => {
      this.align()
      this.directionality?.valueSignal()

      untracked(() => {
        if (this.isOpen()) {
          this.scheduleMeasure(false)
        }
      })
    })
  }

  protected onMouseEnter(): void {
    this.service.cancelScheduledClose()
  }

  protected onMouseLeave(): void {
    this.service.scheduleClose()
  }

  protected onOverlayKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') {
      return
    }

    // Captured before closing, since closing is what clears the active trigger.
    const trigger = this.service.active()?.element

    event.preventDefault()
    this.service.close()
    trigger?.focus({ preventScroll: true })
  }

  private scheduleMeasure(fresh: boolean): void {
    this.instant.set(fresh || this.measured().width === AUTO_SIZE.width)

    afterNextRender(
      {
        read: () => {
          this.measure()

          if (this.instant()) {
            requestAnimationFrame(() => this.instant.set(false))
          }
        },
      },
      { injector: this.injector },
    )
  }

  private measure(): void {
    const element = this.content()?.nativeElement
    if (!element) {
      return
    }

    const size = { width: `${element.offsetWidth}px`, height: `${element.offsetHeight}px` }
    const current = this.measured()

    if (current.width !== size.width || current.height !== size.height) {
      this.measured.set(size)
    }

    this.updateOffset(element.offsetWidth)
    this.observe(element)
  }

  private updateOffset(width: number): void {
    const active = this.service.active()
    const root = this.service.rootElement()
    const view = this.document.defaultView

    if (!active || !root || !view || !isPlatformBrowser(this.platformId)) {
      return
    }

    const trigger = active.element.getBoundingClientRect()
    const bar = root.getBoundingClientRect()

    // `start`/`end` are inline edges: in RTL the popup's start edge is its right edge.
    const rtl = (this.directionality?.value ?? 'ltr') === 'rtl'
    let left: number
    switch (this.align()) {
      case 'center':
        left = trigger.left + trigger.width / 2 - width / 2
        break
      case 'end':
        left = rtl ? trigger.left : trigger.right - width
        break
      default:
        left = rtl ? trigger.right - width : trigger.left
    }

    const rightmost = view.innerWidth - WINDOW_MARGIN - width
    const clamped = Math.max(WINDOW_MARGIN, Math.min(left, rightmost))

    // The pane sits at the bar's inline-start edge, so in RTL its left edge is `bar.right - width`. The translate is
    // physical either way.
    const paneLeft = rtl ? bar.right - width : bar.left
    this.offsetX.set(Math.round(clamped - paneLeft))
  }

  // The content can resize after it is mounted.
  private observe(element: HTMLElement): void {
    if (!isPlatformBrowser(this.platformId) || typeof ResizeObserver === 'undefined') {
      return
    }
    if (this.observedContent === element) {
      return
    }

    this.resizeObserver ??= new ResizeObserver(() => this.measure())

    if (this.observedContent) {
      this.resizeObserver.unobserve(this.observedContent)
    }

    this.resizeObserver.observe(element)
    this.observedContent = element
  }

  private watchWindowResize(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    const view = this.document.defaultView
    if (!view) {
      return
    }

    const onResize = () => this.measure()
    view.addEventListener('resize', onResize)
    this.destroyRef.onDestroy(() => view.removeEventListener('resize', onResize))
  }

  private disconnectObserver(): void {
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.observedContent = null
  }
}
