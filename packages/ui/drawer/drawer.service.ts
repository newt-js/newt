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
import { UiDrawerContainer }       from './drawer-container'
import { UiDrawerOptions }         from './drawer-container'
import { UiDrawerHost }            from './drawer-host'
import { UiDrawerRef }             from './drawer-ref'
import { hasOpenDrawer }           from './drawer-stack'
import { DRAWER_BACKDROP_CLASSES } from './drawer.variants'

type ContentType<T> = ComponentType<T> | TemplateRef<T> | string

export const UI_DRAWER_DATA = new InjectionToken<unknown>('UI_DRAWER_DATA')

/** The {@link UiDrawerOptions.data} the drawer was opened with. Call it in an injection context. */
export function injectDrawerData<T>(): T {
  return inject(UI_DRAWER_DATA) as T
}

@Injectable({
  providedIn: 'root',
})
export class UiDrawerService {
  private readonly overlay = inject(Overlay)
  private readonly injector = inject(Injector)
  private readonly platformId = inject(PLATFORM_ID)
  // Optional: the direction of <html>, used when the caller gives no viewContainerRef to inherit one from.
  private readonly rootDirectionality = inject(Directionality, { optional: true })

  /** Opens a drawer. Outside the browser it returns an inert ref. */
  create<T, U = unknown>(config: UiDrawerOptions<T, U>): UiDrawerRef<T> {
    if (!isPlatformBrowser(this.platformId)) {
      return new UiDrawerRef<T>(null, config, null, this.platformId)
    }

    const overlayRef = this.createOverlay(config)
    const container = this.attachContainer<T, U>(overlayRef, config)
    const drawerRef = this.attachContent<T, U>(config.content as ContentType<T>, container, overlayRef, config)

    return drawerRef
  }

  private createOverlay<T, U>(config: UiDrawerOptions<T, U>): OverlayRef {
    const directionality = this.directionalityFor(config.viewContainerRef)
    const modal = config.mask ?? true
    // A drawer opening on top of another one gets a see-through mask: the drawer
    // underneath dims itself instead, so masks never stack up into a black screen.
    const nested = hasOpenDrawer()

    const overlayRef = this.overlay.create(
      new OverlayConfig({
        direction: directionality?.value ?? 'ltr',
        hasBackdrop: modal,
        backdropClass: nested ? ['bg-transparent'] : DRAWER_BACKDROP_CLASSES,
        positionStrategy: this.overlay.position().global(),
        scrollStrategy: modal ? this.overlay.scrollStrategies.block() : this.overlay.scrollStrategies.noop(),
        disposeOnNavigation: true,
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

  private attachContainer<T, U>(overlayRef: OverlayRef, config: UiDrawerOptions<T, U>) {
    const injector = Injector.create({
      parent: this.injector,
      providers: [
        { provide: OverlayRef, useValue: overlayRef },
        { provide: UiDrawerOptions, useValue: config },
      ],
    })

    const containerPortal = new ComponentPortal<UiDrawerContainer<T, U>>(
      UiDrawerContainer,
      config.viewContainerRef,
      injector,
    )

    return overlayRef.attach<UiDrawerContainer<T, U>>(containerPortal).instance
  }

  private attachContent<T, U>(
    componentOrTemplateRef: ContentType<T>,
    container: UiDrawerContainer<T, U>,
    overlayRef: OverlayRef,
    config: UiDrawerOptions<T, U>,
  ): UiDrawerRef<T> {
    const drawerRef = new UiDrawerRef<T>(overlayRef, config, container, this.platformId)

    if (componentOrTemplateRef instanceof TemplateRef) {
      // TemplatePortal's type requires a ViewContainerRef though it accepts null at runtime, and types
      // the context as T, while the template gets `drawerRef`.
      const vcr = (config.viewContainerRef ?? null) as unknown as ViewContainerRef
      const ctx = { drawerRef } as unknown as T
      container.attachTemplatePortal(new TemplatePortal(componentOrTemplateRef, vcr, ctx))
    } else if (componentOrTemplateRef != null && typeof componentOrTemplateRef !== 'string') {
      // Guard against a missing `content`: without it, `undefined` reaches ComponentPortal and
      // Angular throws NG0919 (DEF_TYPE_UNDEFINED) while creating the component.
      const injector = this.createInjector<T, U>(drawerRef, container, config)
      const contentRef = container.attachComponentPortal<T>(
        new ComponentPortal(componentOrTemplateRef, config.viewContainerRef, injector),
      )
      drawerRef.setComponentInstance(contentRef.instance)
    }

    return drawerRef
  }

  private createInjector<T, U>(
    drawerRef: UiDrawerRef<T>,
    container: UiDrawerContainer<T, U>,
    config: UiDrawerOptions<T, U>,
  ): Injector {
    return Injector.create({
      parent: this.injector,
      providers: [
        { provide: UiDrawerRef, useValue: drawerRef },
        { provide: UiDrawerHost, useValue: container },
        { provide: UI_DRAWER_DATA, useValue: config.data },
      ],
    })
  }
}
