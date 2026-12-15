import { InjectionToken } from '@angular/core'
import type { Signal }    from '@angular/core'

export interface UiInputOtpSlotApi {
  readonly index: Signal<number>
  focus(): void
  updateState(char: string, isActive: boolean, hasFakeCaret: boolean): void
}

export const UI_INPUT_OTP_SLOT = new InjectionToken<UiInputOtpSlotApi>('UiInputOtpSlot')
