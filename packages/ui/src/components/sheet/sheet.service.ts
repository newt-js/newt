import { Directionality }         from '@angular/cdk/bidi'
import type { ComponentType }     from '@angular/cdk/overlay'
import { Overlay }                from '@angular/cdk/overlay'
import { OverlayConfig }          from '@angular/cdk/overlay'
import { OverlayRef }             from '@angular/cdk/overlay'
import { ComponentPortal }        from '@angular/cdk/portal'
import { TemplatePortal }         from '@angular/cdk/portal'
import { isPlatformBrowser }      from '@angular/common'
import { Injectable }             from '@angular/core'
import { InjectionToken }         from '@angular/core'
import { Injector }               from '@angular/core'
import { PLATFORM_ID }            from '@angular/core'
import { TemplateRef }            from '@angular/core'
import type { ViewContainerRef }  from '@angular/core'
import { inject }                 from '@angular/core'
import { takeUntil }              from 'rxjs'
// --------------------------------------------------------
import { UiSheetContainer }       from './sheet-container'
import { UiSheetOptions }         from './sheet-container'
import { UiSheetRef }             from './sheet-ref'
import { SHEET_BACKDROP_CLASSES } from './sheet.variants'

type ContentType<T> = ComponentType<T> | TemplateRef<T> | string

export const UI_SHEET_DATA = new InjectionToken<unknown>('UI_SHEET_DATA')

/** The {@link UiSheetOptions.data} the sheet was opened with. Call it in an injection context. */
export function injectSheetData<T>(): T {
  return inject(UI_SHEET_DATA) as T
}

@Injectable({
  providedIn: 'root',
})
export class UiSheetService {
  private readonly overlay = inject(Overlay)
  private readonly injector = inject(Injector)
  private readonly platformId = inject(PLATFORM_ID)
  // Optional: the direction of <html>, used when the caller gives no viewContainerRef to inherit one from.
  private readonly rootDirectionality = inject(Directionality, { optional: true })

  /** Opens a sheet. Outside the browser it returns an inert ref. */
  create<T, U = unknown>(config: UiSheetOptions<T, U>): UiSheetRef<T> {
    if (!isPlatformBrowser(this.platformId)) {
      return new UiSheetRef<T>(null, config, null, this.platformId)
    }

    const overlayRef = this.createOverlay(config)
    const sheetContainer = this.attachSheetContainer<T, U>(overlayRef, config)
    const sheetRef = this.attachSheetContent<T, U>(
      config.content as ContentType<T>,
      sheetContainer,
      overlayRef,
      config,
    )

    sheetContainer.sheetRef = sheetRef

    return sheetRef
  }

  private createOverlay<T, U>(config: UiSheetOptions<T, U>): OverlayRef {
    const directionality = this.directionalityFor(config.viewContainerRef)
    const overlayRef = this.overlay.create(
      new OverlayConfig({
        direction: directionality?.value ?? 'ltr',
        hasBackdrop: true,
        backdropClass: SHEET_BACKDROP_CLASSES,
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

  private attachSheetContainer<T, U>(overlayRef: OverlayRef, config: UiSheetOptions<T, U>) {
    const injector = Injector.create({
      parent: this.injector,
      providers: [
        { provide: OverlayRef, useValue: overlayRef },
        { provide: UiSheetOptions, useValue: config },
      ],
    })

    const containerPortal = new ComponentPortal<UiSheetContainer<T, U>>(
      UiSheetContainer,
      config.viewContainerRef,
      injector,
    )

    return overlayRef.attach<UiSheetContainer<T, U>>(containerPortal).instance
  }

  private attachSheetContent<T, U>(
    componentOrTemplateRef: ContentType<T>,
    sheetContainer: UiSheetContainer<T, U>,
    overlayRef: OverlayRef,
    config: UiSheetOptions<T, U>,
  ): UiSheetRef<T> {
    const sheetRef = new UiSheetRef<T>(overlayRef, config, sheetContainer, this.platformId)

    if (componentOrTemplateRef instanceof TemplateRef) {
      // TemplatePortal's type requires a ViewContainerRef though it accepts null at runtime, and types
      // the context as T, while the template gets `sheetRef`.
      const vcr = (config.viewContainerRef ?? null) as unknown as ViewContainerRef
      const ctx = { sheetRef } as unknown as T
      sheetContainer.attachTemplatePortal(new TemplatePortal(componentOrTemplateRef, vcr, ctx))
    } else if (componentOrTemplateRef != null && typeof componentOrTemplateRef !== 'string') {
      // Guard against a missing `content`: without it, `undefined` reaches ComponentPortal and
      // Angular throws NG0919 (DEF_TYPE_UNDEFINED) while creating the component.
      const injector = this.createInjector<T, U>(sheetRef, config, sheetContainer)
      const contentRef = sheetContainer.attachComponentPortal<T>(
        new ComponentPortal(componentOrTemplateRef, config.viewContainerRef, injector),
      )
      sheetRef.setComponentInstance(contentRef.instance)
    }

    return sheetRef
  }

  private createInjector<T, U>(
    sheetRef: UiSheetRef<T>,
    config: UiSheetOptions<T, U>,
    sheetContainer: UiSheetContainer<T, U>,
  ): Injector {
    // Parented to the container's element injector, so the content reaches `UiSheetHost`
    // and `[ui-sheet-close]` works in it.
    return Injector.create({
      parent: sheetContainer.injector,
      providers: [
        { provide: UiSheetRef, useValue: sheetRef },
        { provide: UI_SHEET_DATA, useValue: config.data },
      ],
    })
  }
}
