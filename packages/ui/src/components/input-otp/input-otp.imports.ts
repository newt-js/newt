import { ZardInputOtpGroupComponent }     from '@/components/input-otp/input-otp-group.component'
import { ZardInputOtpSeparatorComponent } from '@/components/input-otp/input-otp-separator.component'
import { ZardInputOtpSignalComponent }    from '@/components/input-otp/input-otp-signal.component'
import { ZardInputOtpSlotComponent }      from '@/components/input-otp/input-otp-slot.component'
import { ZardInputOtpComponent }          from '@/components/input-otp/input-otp.component'

export const ZardInputOtpImports = [
  ZardInputOtpComponent,
  ZardInputOtpSignalComponent,
  ZardInputOtpGroupComponent,
  ZardInputOtpSlotComponent,
  ZardInputOtpSeparatorComponent,
] as const;
