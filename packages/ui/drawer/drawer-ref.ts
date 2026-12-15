import type { OverlayRef }        from '@angular/cdk/overlay'
import { UiOverlayRefBase }       from '@newt-js/ui/core'
// --------------------------------------------------------
import type { UiDrawerContainer } from './drawer-container'
import type { UiDrawerOptions }   from './drawer-container'
import { DRAWER_DURATION }        from './drawer.utils'

/**
 * Reference to a drawer opened by {@link UiDrawerService}. Its lifecycle is {@link UiOverlayRefBase}'s,
 * shared with dialog, sheet and alert-dialog, so Escape closes only the topmost overlay.
 */
export class UiDrawerRef<T = unknown, R = unknown, U = unknown> extends UiOverlayRefBase<T, R> {
  constructor(
    overlayRef: OverlayRef | null,
    private readonly config: UiDrawerOptions<T, U>,
    private readonly containerInstance: UiDrawerContainer<T, U> | null,
    platformId: object,
  ) {
    super(overlayRef, config, platformId)
    this.attach(this.containerInstance ? UiDrawerRef.outputsOf(this.containerInstance) : null)
  }

  protected override get defaultDuration(): number {
    return DRAWER_DURATION
  }

  protected override playLeaveAnimation(): void {
    this.containerInstance?.leave()
    this.overlayRef?.detachBackdrop()
  }

  // A non-modal drawer leaves the page usable, so a press outside it must not dismiss it.
  protected override closesOnOutsidePointer(): boolean {
    return (this.config.mask ?? true) && (this.config.closeOnOutsideClick ?? true) && (this.config.dismissible ?? true)
  }

  protected override closesOnEscape(): boolean {
    return this.config.dismissible ?? true
  }
}
