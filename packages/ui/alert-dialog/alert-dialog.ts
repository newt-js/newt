import { Directionality }                 from '@angular/cdk/bidi'
import { Overlay }                        from '@angular/cdk/overlay'
import { OverlayConfig }                  from '@angular/cdk/overlay'
import type { OverlayRef }                from '@angular/cdk/overlay'
import { TemplatePortal }                 from '@angular/cdk/portal'
import { isPlatformBrowser }              from '@angular/common'
import { ChangeDetectionStrategy }        from '@angular/core'
import { Component }                      from '@angular/core'
import { DestroyRef }                     from '@angular/core'
import { Directive }                      from '@angular/core'
import { PLATFORM_ID }                    from '@angular/core'
import type { TemplateRef }               from '@angular/core'
import { ViewContainerRef }               from '@angular/core'
import { ViewEncapsulation }              from '@angular/core'
import { afterNextRender }                from '@angular/core'
import { booleanAttribute }               from '@angular/core'
import { computed }                       from '@angular/core'
import { effect }                         from '@angular/core'
import { forwardRef }                     from '@angular/core'
import { inject }                         from '@angular/core'
import { input }                          from '@angular/core'
import { model }                          from '@angular/core'
import { output }                         from '@angular/core'
import { signal }                         from '@angular/core'
import { untracked }                      from '@angular/core'
import { viewChild }                      from '@angular/core'
import { UiStringTemplateOutlet }         from '@newt-js/ui/core'
import { mergeClasses }                   from '@newt-js/ui/core'
import type { ClassValue }                from 'clsx'
import { filter }                         from 'rxjs'
import { takeUntil }                      from 'rxjs'
// --------------------------------------------------------
import { UiAlertDialogHost }              from './alert-dialog-host'
import { nextAlertDialogId }              from './alert-dialog-host'
import { ALERT_DIALOG_DURATION }          from './alert-dialog-panel'
import { UiAlertDialogPanel }             from './alert-dialog-panel'
import { ALERT_DIALOG_BACKDROP_CLASSES }  from './alert-dialog.variants'
import type { UiAlertDialogSize }         from './alert-dialog.variants'
import { alertDialogDescriptionVariants } from './alert-dialog.variants'
import { alertDialogFooterVariants }      from './alert-dialog.variants'
import { alertDialogHeaderVariants }      from './alert-dialog.variants'
import { alertDialogMediaVariants }       from './alert-dialog.variants'
import { alertDialogTitleVariants }       from './alert-dialog.variants'

const ESCAPE_KEYS = ['Escape', 'Esc']

/** A modal that asks the user for a decision. `UiAlertDialogService.create()` opens the same panel from code. */
@Component({
  selector: 'ui-alert-dialog',
  imports: [UiAlertDialogPanel],
  template: `
    <ng-template #panel>
      <ui-alert-dialog-panel
        [size]="size()"
        [width]="width()"
        [duration]="duration()"
        [state]="state()"
        [ariaLabelledBy]="titleId()"
        [ariaDescribedBy]="descriptionId()"
        [class]="class()"
      >
        <ng-content />
      </ui-alert-dialog-panel>
    </ng-template>
  `,
  // forwardRef: the decorator runs before the class binding exists, so a bare reference throws
  // "Cannot access before initialization" outside the AOT compiler.
  providers: [{ provide: UiAlertDialogHost, useExisting: forwardRef(() => UiAlertDialog) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { style: 'display: contents' },
  exportAs: 'uiAlertDialog',
})
export class UiAlertDialog extends UiAlertDialogHost {
  private readonly overlay = inject(Overlay)
  // Optional: the direction of the declaration site, which is where the overlay content takes its dir from.
  private readonly directionality = inject(Directionality, { optional: true })
  private readonly viewContainerRef = inject(ViewContainerRef)
  private readonly platformId = inject(PLATFORM_ID)
  private readonly destroyRef = inject(DestroyRef)
  private readonly panel = viewChild.required<TemplateRef<void>>('panel')

  /** Open state, two-way bound. */
  readonly open = model(false)
  /** Visual size. `default` widens on sm+ and lays media and title side by side; `sm` stays compact and centered. */
  readonly size = input<UiAlertDialogSize>('default')
  /** Explicit width; leave unset for the size preset. */
  readonly width = input<string | undefined>(undefined)
  /** Whether a click on the mask closes the alert dialog. Off by default: the user has to decide. */
  readonly closeOnOutsideClick = input(false, { transform: booleanAttribute })
  /** How long the enter and leave transitions run, in ms. */
  readonly duration = input(ALERT_DIALOG_DURATION)
  /** Custom classes applied to the panel. */
  readonly class = input<ClassValue>('')

  /** Emitted once the alert dialog is attached to the DOM. */
  readonly afterOpen = output<void>()
  /** Emitted once the alert dialog has finished its exit transition and is gone. */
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
        backdropClass: ALERT_DIALOG_BACKDROP_CLASSES,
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
  selector: 'ui-alert-dialog-header, [ui-alert-dialog-header]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'alert-dialog-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiAlertDialogHeader',
})
export class UiAlertDialogHeader {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(alertDialogHeaderVariants(), this.class()))
}

/** Media slot above the title, usually an icon. The header lays it next to the title on `default` size. */
@Component({
  selector: 'ui-alert-dialog-media, [ui-alert-dialog-media]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'alert-dialog-media',
    '[class]': 'classes()',
  },
  exportAs: 'uiAlertDialogMedia',
})
export class UiAlertDialogMedia {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(alertDialogMediaVariants(), this.class()))
}

@Component({
  selector: 'ui-alert-dialog-title, [ui-alert-dialog-title]',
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
    'data-slot': 'alert-dialog-title',
    role: 'heading',
    'aria-level': '2',
    '[attr.id]': 'id',
    '[class]': 'classes()',
  },
  exportAs: 'uiAlertDialogTitle',
})
export class UiAlertDialogTitle {
  private readonly alertDialog = inject(UiAlertDialogHost, { optional: true })

  readonly class = input<ClassValue>('')
  readonly title = input<string | TemplateRef<void>>()

  protected readonly id = nextAlertDialogId('title')
  protected readonly classes = computed(() => mergeClasses(alertDialogTitleVariants(), this.class()))

  constructor() {
    // Registered after the first render: the panel reads this id through an input binding,
    // and writing to it mid-render would trip change-detection checks in dev mode.
    afterNextRender(() => this.alertDialog?.titleId.set(this.id))

    inject(DestroyRef).onDestroy(() => {
      if (this.alertDialog?.titleId() === this.id) {
        this.alertDialog.titleId.set(null)
      }
    })
  }
}

@Component({
  selector: 'ui-alert-dialog-description, [ui-alert-dialog-description]',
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
    'data-slot': 'alert-dialog-description',
    '[attr.id]': 'id',
    '[class]': 'classes()',
  },
  exportAs: 'uiAlertDialogDescription',
})
export class UiAlertDialogDescription {
  private readonly alertDialog = inject(UiAlertDialogHost, { optional: true })

  readonly class = input<ClassValue>('')
  readonly description = input<string | TemplateRef<void>>()

  protected readonly id = nextAlertDialogId('description')
  protected readonly classes = computed(() => mergeClasses(alertDialogDescriptionVariants(), this.class()))

  constructor() {
    afterNextRender(() => this.alertDialog?.descriptionId.set(this.id))

    inject(DestroyRef).onDestroy(() => {
      if (this.alertDialog?.descriptionId() === this.id) {
        this.alertDialog.descriptionId.set(null)
      }
    })
  }
}

@Component({
  selector: 'ui-alert-dialog-footer, [ui-alert-dialog-footer]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'alert-dialog-footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiAlertDialogFooter',
})
export class UiAlertDialogFooter {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(alertDialogFooterVariants(), this.class()))
}

/** Closes the alert dialog it is projected into, declarative or opened by the service. */
@Directive({
  selector: '[uiAlertDialogClose]',
  host: {
    'data-slot': 'alert-dialog-close',
    '(click)': 'onClick()',
  },
  exportAs: 'uiAlertDialogClose',
})
export class UiAlertDialogClose {
  private readonly alertDialog = inject(UiAlertDialogHost, { optional: true })

  protected onClick(): void {
    this.alertDialog?.requestClose()
  }
}
