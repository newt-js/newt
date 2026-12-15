import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const inputOtpVariants = cva('cn-input-otp')

export const inputOtpGroupVariants = cva('cn-input-otp-group')

export const inputOtpSlotVariants = cva('cn-input-otp-slot disabled:cursor-not-allowed', {
  variants: {
    size: {
      sm: 'cn-input-otp-slot-size-sm',
      default: 'cn-input-otp-slot-size-default',
      lg: 'cn-input-otp-slot-size-lg',
    },
  },
  defaultVariants: {
    size: 'default',
  },
})

export const inputOtpSeparatorVariants = cva('cn-input-otp-separator', {
  variants: {
    size: {
      sm: 'cn-input-otp-separator-size-sm',
      default: 'cn-input-otp-separator-size-default',
      lg: 'cn-input-otp-separator-size-lg',
    },
  },
  defaultVariants: {
    size: 'default',
  },
})

export type UiInputOtpSize = NonNullable<VariantProps<typeof inputOtpSlotVariants>['size']>
export type UiInputOtpVariants = VariantProps<typeof inputOtpVariants>
export type UiInputOtpSlotVariants = VariantProps<typeof inputOtpSlotVariants>
export type UiInputOtpGroupVariants = VariantProps<typeof inputOtpGroupVariants>
export type UiInputOtpSeparatorVariants = VariantProps<typeof inputOtpSeparatorVariants>
