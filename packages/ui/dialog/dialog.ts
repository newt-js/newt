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
import { UiDialogHost }              from './dialog-host'
import { nextDialogId }              from './dialog-host'
import { DIALOG_DURATION }           from './dialog-panel'
import { UiDialogPanel }             from './dialog-panel'
import { DIALOG_BACKDROP_CLASSES }   from './dialog.variants'
import { dialogDescriptionVariants } from './dialog.variants'
import { dialogFooterVariants }      from './dialog.variants'
import { dialogHeaderVariants }      from './dialog.variants'
import { dialogTitleVariants }       from './dialog.variants'

const ESCAPE_KEYS = ['Escape', 'Esc']

/** A modal window over the page. `UiDialogService.create()` opens the same panel from code. */
@Component({
  selector: 'ui-dialog',
  imports: [UiDialogPanel],
  template: `
    <ng-template #panel>
      <ui-dialog-panel
        [closable]="closable()"
        [width]="width()"
        [duration]="duration()"
        [state]="state()"
        [ariaLabelledBy]="titleId()"
        [ariaDescribedBy]="descriptionId()"
        [class]="class()"
        (closeRequested)="requestClose()"
      >
        <ng-content />
      </ui-dialog-panel>
    </ng-template>
  `,
  // forwardRef: the decorator runs before the class binding exists, so a bare reference throws
  // "Cannot access before initialization" outside the AOT compiler.
  providers: [{ provide: UiDialogHost, useExisting: forwardRef(() => UiDialog) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { style: 'display: contents' },
  exportAs: 'uiDialog',
})
export class UiDialog extends UiDialogHost {
  private readonly overlay = inject(Overlay)
  // Optional: the direction of the declaration site, which is where the overlay content takes its dir from.
  private readonly directionality = inject(Directionality, { optional: true })
  private readonly viewContainerRef = inject(ViewContainerRef)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly destroyRef = inject(DestroyRef)
  private readonly panel = viewChild.required<TemplateRef<void>>('panel')

  /** Open state, two-way bound. */
  readonly open = model(false)
  /** Renders the close button in the top corner on the inline-end side. */
  readonly closable = input(true, { transform: booleanAttribute })
  /** Whether a click on the mask closes the dialog. */
  readonly closeOnOutsideClick = input(true, { transform: booleanAttribute })
  /** Explicit width; leave unset for the responsive default. */
  readonly width = input<string | undefined>(undefined)
  /** How long the enter and leave transitions run, in ms. */
  readonly duration = input(DIALOG_DURATION)
  /** Custom classes applied to the panel. */
  readonly class = input<ClassValue>('')

  /** Emitted once the dialog is attached to the DOM. */
  readonly afterOpen = output<void>()
  /** Emitted once the dialog has finished its exit transition and is gone. */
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
        backdropClass: DIALOG_BACKDROP_CLASSES,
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
  selector: 'ui-dialog-header, [ui-dialog-header]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'dialog-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiDialogHeader',
})
export class UiDialogHeader {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(dialogHeaderVariants(), this.class()))
}

@Component({
  selector: 'ui-dialog-title, [ui-dialog-title]',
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
    'data-slot': 'dialog-title',
    role: 'heading',
    'aria-level': '2',
    '[attr.id]': 'id',
    '[class]': 'classes()',
  },
  exportAs: 'uiDialogTitle',
})
export class UiDialogTitle {
  private readonly dialog = inject(UiDialogHost, { optional: true })

  readonly class = input<ClassValue>('')
  readonly title = input<string | TemplateRef<void>>()

  protected readonly id = nextDialogId('title')
  protected readonly classes = computed(() => mergeClasses(dialogTitleVariants(), this.class()))

  constructor() {
    // Registered after the first render: the panel reads this id through an input binding,
    // and writing to it mid-render would trip change-detection checks in dev mode.
    afterNextRender(() => this.dialog?.titleId.set(this.id))

    inject(DestroyRef).onDestroy(() => {
      if (this.dialog?.titleId() === this.id) {
        this.dialog.titleId.set(null)
      }
    })
  }
}

@Component({
  selector: 'ui-dialog-description, [ui-dialog-description]',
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
    'data-slot': 'dialog-description',
    '[attr.id]': 'id',
    '[class]': 'classes()',
  },
  exportAs: 'uiDialogDescription',
})
export class UiDialogDescription {
  private readonly dialog = inject(UiDialogHost, { optional: true })

  readonly class = input<ClassValue>('')
  readonly description = input<string | TemplateRef<void>>()

  protected readonly id = nextDialogId('description')
  protected readonly classes = computed(() => mergeClasses(dialogDescriptionVariants(), this.class()))

  constructor() {
    afterNextRender(() => this.dialog?.descriptionId.set(this.id))

    inject(DestroyRef).onDestroy(() => {
      if (this.dialog?.descriptionId() === this.id) {
        this.dialog.descriptionId.set(null)
      }
    })
  }
}

@Component({
  selector: 'ui-dialog-footer, [ui-dialog-footer]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'dialog-footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiDialogFooter',
})
export class UiDialogFooter {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(dialogFooterVariants(), this.class()))
}

/** Closes the dialog it is projected into, declarative or opened by the service. */
@Directive({
  selector: '[uiDialogClose]',
  host: {
    'data-slot': 'dialog-close',
    '(click)': 'onClick()',
  },
  exportAs: 'uiDialogClose',
})
export class UiDialogClose {
  private readonly dialog = inject(UiDialogHost, { optional: true })

  protected onClick(): void {
    this.dialog?.requestClose()
  }
}
