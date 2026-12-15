import { Directionality }            from '@angular/cdk/bidi'
import { Overlay }                   from '@angular/cdk/overlay'
import { OverlayConfig }             from '@angular/cdk/overlay'
import type { OverlayRef }           from '@angular/cdk/overlay'
import { TemplatePortal }            from '@angular/cdk/portal'
import { isPlatformBrowser }         from '@angular/common'
import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { DestroyRef }                from '@angular/core'
import { Directive }                 from '@angular/core'
import { PLATFORM_ID }               from '@angular/core'
import type { TemplateRef }          from '@angular/core'
import { ViewContainerRef }          from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { afterNextRender }           from '@angular/core'
import { booleanAttribute }          from '@angular/core'
import { computed }                  from '@angular/core'
import { effect }                    from '@angular/core'
import { forwardRef }                from '@angular/core'
import { inject }                    from '@angular/core'
import { input }                     from '@angular/core'
import { model }                     from '@angular/core'
import { output }                    from '@angular/core'
import { signal }                    from '@angular/core'
import { untracked }                 from '@angular/core'
import { viewChild }                 from '@angular/core'
import { UiStringTemplateOutlet }    from '@newt-js/ui/core'
import { mergeClasses }              from '@newt-js/ui/core'
import type { ClassValue }           from 'clsx'
import { filter }                    from 'rxjs'
import { takeUntil }                 from 'rxjs'
// --------------------------------------------------------
import { UiDrawerHost }              from './drawer-host'
import { nextDrawerId }              from './drawer-host'
import { UiDrawerPanel }             from './drawer-panel'
import { hasOpenDrawer }             from './drawer-stack'
import { DRAWER_DURATION }           from './drawer.utils'
import type { UiDrawerSnapPoint }    from './drawer.utils'
import { DRAWER_BACKDROP_CLASSES }   from './drawer.variants'
import type { UiDrawerSide }         from './drawer.variants'
import { drawerDescriptionVariants } from './drawer.variants'
import { drawerFooterVariants }      from './drawer.variants'
import { drawerHeaderVariants }      from './drawer.variants'
import { drawerTitleVariants }       from './drawer.variants'

const ESCAPE_KEYS = ['Escape', 'Esc']

/**
 * A floating panel that slides in from an edge of the screen. A flick dismisses it, a drag moves it
 * between snap points.
 */
@Component({
  selector: 'ui-drawer',
  imports: [UiDrawerPanel],
  template: `
    <ng-template #panel>
      <ui-drawer-panel
        [side]="side()"
        [snapPoints]="snapPoints()"
        [snapPoint]="snapPoint()"
        (snapPointChange)="snapPoint.set($event)"
        [dismissible]="dismissible()"
        [handle]="handle()"
        [modal]="modal()"
        [state]="state()"
        [duration]="duration"
        [ariaLabelledBy]="titleId()"
        [ariaDescribedBy]="descriptionId()"
        [class]="class()"
        (closeRequested)="requestClose()"
      >
        <ng-content />
      </ui-drawer-panel>
    </ng-template>
  `,
  // forwardRef: the decorator runs before the class binding exists, so a bare reference throws
  // "Cannot access before initialization" outside the AOT compiler.
  providers: [{ provide: UiDrawerHost, useExisting: forwardRef(() => UiDrawer) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { style: 'display: contents' },
  exportAs: 'uiDrawer',
})
export class UiDrawer extends UiDrawerHost {
  private readonly overlay = inject(Overlay)
  // Optional: the direction of the declaration site, which is where the overlay content takes its dir from.
  private readonly directionality = inject(Directionality, { optional: true })
  private readonly viewContainerRef = inject(ViewContainerRef)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly destroyRef = inject(DestroyRef)

  private readonly panel = viewChild.required<TemplateRef<void>>('panel')

  /** Open state, two-way bound. */
  readonly open = model(false)
  /** Edge of the screen the drawer slides from. */
  readonly side = input<UiDrawerSide>('bottom')
  /** Snap sizes: `0–1` is a viewport fraction, above that pixels, strings keep their unit. */
  readonly snapPoints = input<readonly UiDrawerSnapPoint[] | undefined>(undefined)
  /** Active snap point, two-way bound. Defaults to the first one. */
  readonly snapPoint = model<UiDrawerSnapPoint | undefined>(undefined)
  /** Whether swiping, the mask and Escape can close the drawer. */
  readonly dismissible = input(true, { transform: booleanAttribute })
  /** Whether a click on the mask closes the drawer, while it is dismissible. */
  readonly closeOnOutsideClick = input(true, { transform: booleanAttribute })
  /** Renders the swipe handle. */
  readonly handle = input(false, { transform: booleanAttribute })
  /** Renders the mask and blocks the page behind. Set false for a non-modal drawer. */
  readonly modal = input(true, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  /** Emitted once the drawer has finished its exit animation and is gone. */
  readonly afterClose = output<void>()
  /** Emitted once the drawer is attached to the DOM. */
  readonly afterOpen = output<void>()

  readonly titleId = signal<string | null>(null)
  readonly descriptionId = signal<string | null>(null)

  protected readonly state = signal<'open' | 'closed'>('open')
  protected readonly duration = DRAWER_DURATION

  private overlayRef: OverlayRef | null = null
  private disposeTimer: ReturnType<typeof setTimeout> | null = null
  private previouslyFocused: HTMLElement | null = null
  private destroyed = false

  constructor() {
    super()

    effect(() => {
      const open = this.open()
      untracked(() => (open ? this.openOverlay() : this.startClose()))
    })

    this.destroyRef.onDestroy(() => {
      this.destroyed = true
      this.dispose()
    })
  }

  requestClose(): void {
    if (!this.dismissible()) {
      return
    }
    this.open.set(false)
  }

  private openOverlay(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    // Re-opening mid-exit: keep the same overlay and reverse the animation.
    if (this.overlayRef) {
      this.clearDisposeTimer()
      this.state.set('open')
      return
    }

    this.previouslyFocused = document.activeElement as HTMLElement | null
    this.state.set('open')

    const modal = this.modal()
    // A drawer opening on top of another one gets a see-through mask: the drawer
    // underneath dims itself instead, so masks never stack up into a black screen.
    const nested = hasOpenDrawer()

    const overlayRef = this.overlay.create(
      new OverlayConfig({
        direction: this.directionality?.value ?? 'ltr',
        hasBackdrop: modal,
        backdropClass: nested ? ['bg-transparent'] : DRAWER_BACKDROP_CLASSES,
        positionStrategy: this.overlay.position().global(),
        scrollStrategy: modal ? this.overlay.scrollStrategies.block() : this.overlay.scrollStrategies.noop(),
        disposeOnNavigation: true,
      }),
    )
    this.overlayRef = overlayRef

    // A [dir] switch while the overlay is open updates it in place: the panel keeps its content and mirrors.
    this.directionality?.change
      .pipe(takeUntil(overlayRef.detachments()))
      .subscribe(() => overlayRef.setDirection(this.directionality?.value ?? 'ltr'))

    overlayRef.attach(new TemplatePortal(this.panel(), this.viewContainerRef))

    overlayRef.backdropClick().subscribe(() => {
      if (this.closeOnOutsideClick()) {
        this.requestClose()
      }
    })
    overlayRef
      .keydownEvents()
      .pipe(filter(event => ESCAPE_KEYS.includes(event.key)))
      .subscribe(event => {
        event.preventDefault()
        this.requestClose()
      })

    this.afterOpen.emit()
  }

  private startClose(): void {
    if (!this.overlayRef || this.disposeTimer !== null) {
      return
    }

    this.state.set('closed')
    this.overlayRef.detachBackdrop()
    this.disposeTimer = setTimeout(() => this.dispose(), this.duration)
  }

  private dispose(): void {
    this.clearDisposeTimer()
    if (!this.overlayRef) {
      return
    }

    this.overlayRef.dispose()
    this.overlayRef = null

    if (this.previouslyFocused?.isConnected) {
      this.previouslyFocused.focus()
    }
    this.previouslyFocused = null

    // Teardown disposes the overlay too, but the output is already gone by then.
    if (!this.destroyed) {
      this.afterClose.emit()
    }
  }

  private clearDisposeTimer(): void {
    if (this.disposeTimer === null) {
      return
    }

    clearTimeout(this.disposeTimer)
    this.disposeTimer = null
  }
}

@Component({
  selector: 'ui-drawer-header, [ui-drawer-header]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'drawer-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiDrawerHeader',
})
export class UiDrawerHeader {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(drawerHeaderVariants(), this.class()))
}

@Component({
  selector: 'ui-drawer-title, [ui-drawer-title]',
  imports: [UiStringTemplateOutlet],
  template: `
    <ng-container *uiStringTemplateOutlet="title()">
      {{ title() }}
      <ng-content />
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    // The title input is content, not the host's tooltip.
    '[attr.title]': 'null',
    'data-slot': 'drawer-title',
    '[attr.id]': 'id',
    '[class]': 'classes()',
  },
  exportAs: 'uiDrawerTitle',
})
export class UiDrawerTitle {
  private readonly drawer = inject(UiDrawerHost, { optional: true })

  readonly class = input<ClassValue>('')
  readonly title = input<string | TemplateRef<void>>()

  protected readonly id = nextDrawerId('title')
  protected readonly classes = computed(() => mergeClasses(drawerTitleVariants(), this.class()))

  constructor() {
    // Registered after the first render: the panel reads this id through an input binding,
    // and writing to it mid-render would trip change-detection checks in dev mode.
    afterNextRender(() => this.drawer?.titleId.set(this.id))

    inject(DestroyRef).onDestroy(() => {
      if (this.drawer?.titleId() === this.id) {
        this.drawer.titleId.set(null)
      }
    })
  }
}

@Component({
  selector: 'ui-drawer-description, [ui-drawer-description]',
  imports: [UiStringTemplateOutlet],
  template: `
    <ng-container *uiStringTemplateOutlet="description()">
      {{ description() }}
      <ng-content />
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'drawer-description',
    '[attr.id]': 'id',
    '[class]': 'classes()',
  },
  exportAs: 'uiDrawerDescription',
})
export class UiDrawerDescription {
  private readonly drawer = inject(UiDrawerHost, { optional: true })

  readonly class = input<ClassValue>('')
  readonly description = input<string | TemplateRef<void>>()

  protected readonly id = nextDrawerId('description')
  protected readonly classes = computed(() => mergeClasses(drawerDescriptionVariants(), this.class()))

  constructor() {
    afterNextRender(() => this.drawer?.descriptionId.set(this.id))

    inject(DestroyRef).onDestroy(() => {
      if (this.drawer?.descriptionId() === this.id) {
        this.drawer.descriptionId.set(null)
      }
    })
  }
}

@Component({
  selector: 'ui-drawer-footer, [ui-drawer-footer]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'drawer-footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiDrawerFooter',
})
export class UiDrawerFooter {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(drawerFooterVariants(), this.class()))
}

/** Closes the drawer it is projected into, declarative or opened by the service. */
@Directive({
  selector: '[uiDrawerClose]',
  host: {
    'data-slot': 'drawer-close',
    '(click)': 'onClick()',
  },
  exportAs: 'uiDrawerClose',
})
export class UiDrawerClose {
  private readonly drawer = inject(UiDrawerHost, { optional: true })

  protected onClick(): void {
    this.drawer?.requestClose()
  }
}
