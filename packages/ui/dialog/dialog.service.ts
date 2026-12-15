import { Directionality }          from '@angular/cdk/bidi'
import type { ComponentType }      from '@angular/cdk/overlay'
import { Overlay }                 from '@angular/cdk/overlay'
import { OverlayConfig }           from '@angular/cdk/overlay'
import { OverlayRef }              from '@angular/cdk/overlay'
import { ComponentPortal }         from '@angular/cdk/portal'
import { TemplatePortal }          from '@angular/cdk/portal'
import { isPlatformBrowser }       from '@angular/common'
import { Injectable }              from '@angular/core'
import { InjectionToken }          from '@angular/core'
import { Injector }                from '@angular/core'
import { PLATFORM_ID }             from '@angular/core'
import { TemplateRef }             from '@angular/core'
import type { ViewContainerRef }   from '@angular/core'
import { inject }                  from '@angular/core'
import { takeUntil }               from 'rxjs'
// --------------------------------------------------------
import { UiDialogContainer }       from './dialog-container'
import { UiDialogOptions }         from './dialog-container'
import { UiDialogRef }             from './dialog-ref'
import { DIALOG_BACKDROP_CLASSES } from './dialog.variants'

type ContentType<T> = ComponentType<T> | TemplateRef<T> | string

export const UI_DIALOG_DATA = new InjectionToken<unknown>('UI_DIALOG_DATA')

/** The {@link UiDialogOptions.data} the dialog was opened with. Call it in an injection context. */
export function injectDialogData<T>(): T {
  return inject(UI_DIALOG_DATA) as T
}

@Injectable({
  providedIn: 'root',
})
export class UiDialogService {
  private readonly overlay = inject(Overlay)
  private readonly injector = inject(Injector)
  private readonly platformId = inject(PLATFORM_ID)
  // Optional: the direction of <html>, used when the caller gives no viewContainerRef to inherit one from.
  private readonly rootDirectionality = inject(Directionality, { optional: true })

  /** Opens a dialog. Outside the browser it returns an inert ref. */
  create<T, U = unknown>(config: UiDialogOptions<T, U>): UiDialogRef<T> {
    if (!isPlatformBrowser(this.platformId)) {
      return new UiDialogRef<T>(null, config, null, this.platformId)
    }

    const overlayRef = this.createOverlay(config)
    const dialogContainer = this.attachDialogContainer<T, U>(overlayRef, config)
    const dialogRef = this.attachDialogContent<T, U>(
      config.content as ContentType<T>,
      dialogContainer,
      overlayRef,
      config,
    )

    dialogContainer.dialogRef = dialogRef

    return dialogRef
  }

  private createOverlay<T, U>(config: UiDialogOptions<T, U>): OverlayRef {
    const directionality = this.directionalityFor(config.viewContainerRef)
    const overlayRef = this.overlay.create(
      new OverlayConfig({
        direction: directionality?.value ?? 'ltr',
        hasBackdrop: true,
        backdropClass: DIALOG_BACKDROP_CLASSES,
        positionStrategy: this.overlay.position().global(),
        scrollStrategy: this.overlay.scrollStrategies.block(),
      }),
    )

    // A [dir] switch while the overlay is open updates it in place: the panel keeps its content and mirrors.
    directionality?.change
      .pipe(takeUntil(overlayRef.detachments()))
      .subscribe(() => overlayRef.setDirection(directionality.value))

    return overlayRef
  }

  /** The direction of where the overlay was requested from (viewContainerRef), falling back to <html>. */
  private directionalityFor(viewContainerRef?: ViewContainerRef): Directionality | null {
    return viewContainerRef?.injector.get(Directionality, null) ?? this.rootDirectionality
  }

  private attachDialogContainer<T, U>(overlayRef: OverlayRef, config: UiDialogOptions<T, U>) {
    const injector = Injector.create({
      parent: this.injector,
      providers: [
        { provide: OverlayRef, useValue: overlayRef },
        { provide: UiDialogOptions, useValue: config },
      ],
    })

    const containerPortal = new ComponentPortal<UiDialogContainer<T, U>>(
      UiDialogContainer,
      config.viewContainerRef,
      injector,
    )

    return overlayRef.attach<UiDialogContainer<T, U>>(containerPortal).instance
  }

  private attachDialogContent<T, U>(
    componentOrTemplateRef: ContentType<T>,
    dialogContainer: UiDialogContainer<T, U>,
    overlayRef: OverlayRef,
    config: UiDialogOptions<T, U>,
  ): UiDialogRef<T> {
    const dialogRef = new UiDialogRef<T>(overlayRef, config, dialogContainer, this.platformId)

    if (componentOrTemplateRef instanceof TemplateRef) {
      // TemplatePortal's type requires a ViewContainerRef though it accepts null at runtime, and types
      // the context as T, while the template gets `dialogRef`.
      const vcr = (config.viewContainerRef ?? null) as unknown as ViewContainerRef
      const ctx = { dialogRef } as unknown as T
      dialogContainer.attachTemplatePortal(new TemplatePortal(componentOrTemplateRef, vcr, ctx))
    } else if (componentOrTemplateRef != null && typeof componentOrTemplateRef !== 'string') {
      // Guard against a missing `content`: without it, `undefined` reaches ComponentPortal and
      // Angular throws NG0919 (DEF_TYPE_UNDEFINED) while creating the component.
      const injector = this.createInjector<T, U>(dialogRef, config, dialogContainer)
      const contentRef = dialogContainer.attachComponentPortal<T>(
        new ComponentPortal(componentOrTemplateRef, config.viewContainerRef, injector),
      )
      dialogRef.setComponentInstance(contentRef.instance)
    }

    return dialogRef
  }

  private createInjector<T, U>(
    dialogRef: UiDialogRef<T>,
    config: UiDialogOptions<T, U>,
    dialogContainer: UiDialogContainer<T, U>,
  ): Injector {
    // Parented to the container's element injector, so the content reaches `UiDialogHost`
    // and `[ui-dialog-close]` works in it.
    return Injector.create({
      parent: dialogContainer.injector,
      providers: [
        { provide: UiDialogRef, useValue: dialogRef },
        { provide: UI_DIALOG_DATA, useValue: config.data },
      ],
    })
  }
}
