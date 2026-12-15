import { Directionality }                from '@angular/cdk/bidi'
import { Overlay }                       from '@angular/cdk/overlay'
import { OverlayConfig }                 from '@angular/cdk/overlay'
import { OverlayRef }                    from '@angular/cdk/overlay'
import { ComponentPortal }               from '@angular/cdk/portal'
import { isPlatformBrowser }             from '@angular/common'
import { Injectable }                    from '@angular/core'
import { InjectionToken }                from '@angular/core'
import { Injector }                      from '@angular/core'
import { PLATFORM_ID }                   from '@angular/core'
import type { ViewContainerRef }         from '@angular/core'
import { inject }                        from '@angular/core'
import { takeUntil }                     from 'rxjs'
// --------------------------------------------------------
import { UiAlertDialogContainer }        from './alert-dialog-container'
import { UiAlertDialogOptions }          from './alert-dialog-container'
import { UiAlertDialogRef }              from './alert-dialog-ref'
import { ALERT_DIALOG_BACKDROP_CLASSES } from './alert-dialog.variants'

export const UI_ALERT_DIALOG_DATA = new InjectionToken<unknown>('UI_ALERT_DIALOG_DATA')

/** The {@link UiAlertDialogOptions.data} the alert dialog was opened with. Call it in an injection context. */
export function injectAlertDialogData<T>(): T {
  return inject(UI_ALERT_DIALOG_DATA) as T
}

@Injectable({
  providedIn: 'root',
})
export class UiAlertDialogService {
  private readonly overlay = inject(Overlay)
  private readonly injector = inject(Injector)
  private readonly platformId = inject(PLATFORM_ID)
  // Optional: the direction of <html>, used when the caller gives no viewContainerRef to inherit one from.
  private readonly rootDirectionality = inject(Directionality, { optional: true })

  /** Opens an alert dialog. Outside the browser it returns an inert ref. */
  create<T>(config: UiAlertDialogOptions<T>): UiAlertDialogRef<T> {
    if (!isPlatformBrowser(this.platformId)) {
      return new UiAlertDialogRef<T>(null, config, null, this.platformId)
    }

    const overlayRef = this.createOverlay(config)
    const alertDialogContainer = this.attachAlertDialogContainer<T>(overlayRef, config)
    const alertDialogRef = new UiAlertDialogRef<T>(overlayRef, config, alertDialogContainer, this.platformId)

    alertDialogContainer.alertDialogRef = alertDialogRef

    return alertDialogRef
  }

  confirm<T>(
    config: Omit<UiAlertDialogOptions<T>, 'okText' | 'cancelText'> & {
      okText?: string
      cancelText?: string
    },
  ): UiAlertDialogRef<T> {
    return this.create({
      ...config,
      okText: config.okText ?? 'Confirm',
      cancelText: config.cancelText ?? 'Cancel',
      okDestructive: config.okDestructive ?? false,
    })
  }

  warning<T>(config: Omit<UiAlertDialogOptions<T>, 'okText'> & { okText?: string }): UiAlertDialogRef<T> {
    return this.create({
      ...config,
      okText: config.okText ?? 'OK',
      cancelText: null,
    })
  }

  info<T>(config: Omit<UiAlertDialogOptions<T>, 'okText'> & { okText?: string }): UiAlertDialogRef<T> {
    return this.create({
      ...config,
      okText: config.okText ?? 'OK',
      cancelText: null,
    })
  }

  private createOverlay<T>(config: UiAlertDialogOptions<T>): OverlayRef {
    const directionality = this.directionalityFor(config.viewContainerRef)
    const overlayRef = this.overlay.create(
      new OverlayConfig({
        direction: directionality?.value ?? 'ltr',
        hasBackdrop: true,
        backdropClass: ALERT_DIALOG_BACKDROP_CLASSES,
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

  private attachAlertDialogContainer<T>(overlayRef: OverlayRef, config: UiAlertDialogOptions<T>) {
    const injector = Injector.create({
      parent: this.injector,
      providers: [
        { provide: OverlayRef, useValue: overlayRef },
        { provide: UiAlertDialogOptions, useValue: config },
        { provide: UI_ALERT_DIALOG_DATA, useValue: config.data },
      ],
    })

    const containerPortal = new ComponentPortal<UiAlertDialogContainer<T>>(
      UiAlertDialogContainer,
      config.viewContainerRef,
      injector,
    )

    return overlayRef.attach(containerPortal).instance
  }
}
