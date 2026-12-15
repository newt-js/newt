import type { OverlayRef }             from '@angular/cdk/overlay'
import { UiOverlayRefBase }            from '@newt-js/ui/core'
// --------------------------------------------------------
import type { UiAlertDialogContainer } from './alert-dialog-container'
import type { UiAlertDialogOptions }   from './alert-dialog-container'
import { ALERT_DIALOG_DURATION }       from './alert-dialog-panel'

/**
 * Reference to an alert dialog opened by {@link UiAlertDialogService}. It answers yes or no, so it
 * closes with no result: `result()` stays undefined and what the callbacks return is dropped. The
 * rest of the lifecycle is {@link UiOverlayRefBase}'s, shared with dialog, sheet and drawer.
 */
export class UiAlertDialogRef<T = unknown> extends UiOverlayRefBase<T, void> {
  constructor(
    overlayRef: OverlayRef | null,
    private readonly config: UiAlertDialogOptions<T>,
    private readonly containerInstance: UiAlertDialogContainer<T> | null,
    platformId: object,
  ) {
    super(overlayRef, config, platformId)
    this.attach(this.containerInstance ? UiAlertDialogRef.outputsOf(this.containerInstance) : null)
  }

  protected override get defaultDuration(): number {
    return ALERT_DIALOG_DURATION
  }

  protected override playLeaveAnimation(): void {
    this.containerInstance?.leave()
    this.overlayRef?.detachBackdrop()
  }

  protected override closesOnOutsidePointer(): boolean {
    return this.config.closeOnOutsideClick ?? false
  }

  protected override forwardsCallbackResult(): boolean {
    return false
  }

  /** There is no content component to hand over, so the callbacks get the dialog's `data`. */
  protected override callbackArgument(): T {
    return this.config.data as T
  }
}
