import type { OverlayRef }       from '@angular/cdk/overlay'
import { UiOverlayRefBase }      from '@newt-js/ui/core'
// --------------------------------------------------------
import type { UiSheetContainer } from './sheet-container'
import type { UiSheetOptions }   from './sheet-container'
import { SHEET_DURATION }        from './sheet-panel'

/**
 * Reference to a sheet opened by {@link UiSheetService}. Its lifecycle is {@link UiOverlayRefBase}'s,
 * shared with dialog, drawer and alert-dialog; only the leave animation and the mask are the sheet's.
 */
export class UiSheetRef<T = unknown, R = unknown, U = unknown> extends UiOverlayRefBase<T, R> {
  constructor(
    overlayRef: OverlayRef | null,
    private readonly config: UiSheetOptions<T, U>,
    private readonly containerInstance: UiSheetContainer<T, U> | null,
    platformId: object,
  ) {
    super(overlayRef, config, platformId)
    this.attach(this.containerInstance ? UiSheetRef.outputsOf(this.containerInstance) : null)
  }

  protected override get defaultDuration(): number {
    return SHEET_DURATION
  }

  protected override playLeaveAnimation(): void {
    this.containerInstance?.leave()
    this.overlayRef?.detachBackdrop()
  }

  protected override closesOnOutsidePointer(): boolean {
    return this.config.closeOnOutsideClick ?? true
  }
}
