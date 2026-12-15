import type { OverlayRef }        from '@angular/cdk/overlay'
import { UiOverlayRefBase }       from '@newt-js/ui/core'
// --------------------------------------------------------
import type { UiDialogContainer } from './dialog-container'
import type { UiDialogOptions }   from './dialog-container'
import { DIALOG_DURATION }        from './dialog-panel'

/**
 * Reference to a dialog opened by {@link UiDialogService}. Its lifecycle is {@link UiOverlayRefBase}'s,
 * shared with sheet, drawer and alert-dialog, so Escape closes only the topmost overlay.
 */
export class UiDialogRef<T = unknown, R = unknown, U = unknown> extends UiOverlayRefBase<T, R> {
  constructor(
    overlayRef: OverlayRef | null,
    private readonly config: UiDialogOptions<T, U>,
    private readonly containerInstance: UiDialogContainer<T, U> | null,
    platformId: object,
  ) {
    super(overlayRef, config, platformId)
    this.attach(this.containerInstance ? UiDialogRef.outputsOf(this.containerInstance) : null)
  }

  protected override get defaultDuration(): number {
    return DIALOG_DURATION
  }

  protected override playLeaveAnimation(): void {
    this.containerInstance?.leave()
    this.overlayRef?.detachBackdrop()
  }

  protected override closesOnOutsidePointer(): boolean {
    return this.config.closeOnOutsideClick ?? true
  }
}
