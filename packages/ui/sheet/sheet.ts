import { Directionality }           from '@angular/cdk/bidi'
import { Overlay }                  from '@angular/cdk/overlay'
import { OverlayConfig }            from '@angular/cdk/overlay'
import type { OverlayRef }          from '@angular/cdk/overlay'
import { TemplatePortal }           from '@angular/cdk/portal'
import { isPlatformBrowser }        from '@angular/common'
import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { DestroyRef }               from '@angular/core'
import { Directive }                from '@angular/core'
import { PLATFORM_ID }              from '@angular/core'
import type { TemplateRef }         from '@angular/core'
import { ViewContainerRef }         from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { afterNextRender }          from '@angular/core'
import { booleanAttribute }         from '@angular/core'
import { computed }                 from '@angular/core'
import { effect }                   from '@angular/core'
import { forwardRef }               from '@angular/core'
import { inject }                   from '@angular/core'
import { input }                    from '@angular/core'
import { model }                    from '@angular/core'
import { output }                   from '@angular/core'
import { signal }                   from '@angular/core'
import { untracked }                from '@angular/core'
import { viewChild }                from '@angular/core'
import { UiStringTemplateOutlet }   from '@newt-js/ui/core'
import { mergeClasses }             from '@newt-js/ui/core'
import type { ClassValue }          from 'clsx'
import { filter }                   from 'rxjs'
import { takeUntil }                from 'rxjs'
// --------------------------------------------------------
import { UiSheetHost }              from './sheet-host'
import { nextSheetId }              from './sheet-host'
import { SHEET_DURATION }           from './sheet-panel'
import { UiSheetPanel }             from './sheet-panel'
import type { UiSheetSide }         from './sheet-panel'
import type { UiSheetSize }         from './sheet-panel'
import { SHEET_BACKDROP_CLASSES }   from './sheet.variants'
import { sheetDescriptionVariants } from './sheet.variants'
import { sheetFooterVariants }      from './sheet.variants'
import { sheetHeaderVariants }      from './sheet.variants'
import { sheetTitleVariants }       from './sheet.variants'

const ESCAPE_KEYS = ['Escape', 'Esc']

/** A panel that slides in from an edge of the screen. `UiSheetService.create()` opens the same panel from code. */
@Component({
  selector: 'ui-sheet',
  imports: [UiSheetPanel],
  template: `
    <ng-template #panel>
      <ui-sheet-panel
        [side]="side()"
        [size]="size()"
        [width]="width()"
        [height]="height()"
        [closable]="closable()"
        [duration]="duration()"
        [state]="state()"
        [ariaLabelledBy]="titleId()"
        [ariaDescribedBy]="descriptionId()"
        [class]="class()"
        (closeRequested)="requestClose()"
      >
        <ng-content />
      </ui-sheet-panel>
    </ng-template>
  `,
  // forwardRef: the decorator runs before the class binding exists, so a bare reference throws
  // "Cannot access before initialization" outside the AOT compiler.
  providers: [{ provide: UiSheetHost, useExisting: forwardRef(() => UiSheet) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { style: 'display: contents' },
  exportAs: 'uiSheet',
})
export class UiSheet extends UiSheetHost {
  private readonly overlay = inject(Overlay)
  // Optional: the direction of the declaration site, which is where the overlay content takes its dir from.
  private readonly directionality = inject(Directionality, { optional: true })
  private readonly viewContainerRef = inject(ViewContainerRef)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly destroyRef = inject(DestroyRef)
  private readonly panel = viewChild.required<TemplateRef<void>>('panel')

  /** Open state, two-way bound. */
  readonly open = model(false)
  /** Edge of the screen the sheet slides from. */
  readonly side = input<UiSheetSide>('right')
  /** Preset width (left/right) or height (top/bottom). Ignored once `width` or `height` is set. */
  readonly size = input<UiSheetSize>('default')
  /** Explicit width, for left/right sheets. */
  readonly width = input<string | undefined>(undefined)
  /** Explicit height, for top/bottom sheets. */
  readonly height = input<string | undefined>(undefined)
  /** Renders the close button in the top corner on the inline-end side. */
  readonly closable = input(true, { transform: booleanAttribute })
  /** Whether a click on the mask closes the sheet. */
  readonly closeOnOutsideClick = input(true, { transform: booleanAttribute })
  /** How long the enter and leave transitions run, in ms. */
  readonly duration = input(SHEET_DURATION)
  /** Custom classes applied to the panel. */
  readonly class = input<ClassValue>('')

  /** Emitted once the sheet is attached to the DOM. */
  readonly afterOpen = output<void>()
  /** Emitted once the sheet has finished its exit transition and is gone. */
  readonly afterClose = output<void>()

  readonly titleId = signal<string | null>(null)
  readonly descriptionId = signal<string | null>(null)

  protected readonly state = signal<'open' | 'closed'>('open')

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
    this.open.set(false)
  }

  private openOverlay(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return
    }

    // Re-opening mid-exit: keep the same overlay and reverse the transition.
    if (this.overlayRef) {
      this.clearDisposeTimer()
      this.state.set('open')
      return
    }

    this.previouslyFocused = document.activeElement as HTMLElement | null
    this.state.set('open')

    const overlayRef = this.overlay.create(
      new OverlayConfig({
        direction: this.directionality?.value ?? 'ltr',
        hasBackdrop: true,
        backdropClass: SHEET_BACKDROP_CLASSES,
        positionStrategy: this.overlay.position().global(),
        scrollStrategy: this.overlay.scrollStrategies.block(),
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
    this.disposeTimer = setTimeout(() => this.dispose(), this.duration())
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
  selector: 'ui-sheet-header, [ui-sheet-header]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sheet-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiSheetHeader',
})
export class UiSheetHeader {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sheetHeaderVariants(), this.class()))
}

@Component({
  selector: 'ui-sheet-title, [ui-sheet-title]',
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
    'data-slot': 'sheet-title',
    role: 'heading',
    'aria-level': '2',
    '[attr.id]': 'id',
    '[class]': 'classes()',
  },
  exportAs: 'uiSheetTitle',
})
export class UiSheetTitle {
  private readonly sheet = inject(UiSheetHost, { optional: true })

  readonly class = input<ClassValue>('')
  readonly title = input<string | TemplateRef<void>>()

  protected readonly id = nextSheetId('title')
  protected readonly classes = computed(() => mergeClasses(sheetTitleVariants(), this.class()))

  constructor() {
    // Registered after the first render: the panel reads this id through an input binding,
    // and writing to it mid-render would trip change-detection checks in dev mode.
    afterNextRender(() => this.sheet?.titleId.set(this.id))

    inject(DestroyRef).onDestroy(() => {
      if (this.sheet?.titleId() === this.id) {
        this.sheet.titleId.set(null)
      }
    })
  }
}

@Component({
  selector: 'ui-sheet-description, [ui-sheet-description]',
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
    'data-slot': 'sheet-description',
    '[attr.id]': 'id',
    '[class]': 'classes()',
  },
  exportAs: 'uiSheetDescription',
})
export class UiSheetDescription {
  private readonly sheet = inject(UiSheetHost, { optional: true })

  readonly class = input<ClassValue>('')
  readonly description = input<string | TemplateRef<void>>()

  protected readonly id = nextSheetId('description')
  protected readonly classes = computed(() => mergeClasses(sheetDescriptionVariants(), this.class()))

  constructor() {
    afterNextRender(() => this.sheet?.descriptionId.set(this.id))

    inject(DestroyRef).onDestroy(() => {
      if (this.sheet?.descriptionId() === this.id) {
        this.sheet.descriptionId.set(null)
      }
    })
  }
}

@Component({
  selector: 'ui-sheet-footer, [ui-sheet-footer]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sheet-footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiSheetFooter',
})
export class UiSheetFooter {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sheetFooterVariants(), this.class()))
}

/** Closes the sheet it is projected into, declarative or opened by the service. */
@Directive({
  selector: '[uiSheetClose]',
  host: {
    'data-slot': 'sheet-close',
    '(click)': 'onClick()',
  },
  exportAs: 'uiSheetClose',
})
export class UiSheetClose {
  private readonly sheet = inject(UiSheetHost, { optional: true })

  protected onClick(): void {
    this.sheet?.requestClose()
  }
}
