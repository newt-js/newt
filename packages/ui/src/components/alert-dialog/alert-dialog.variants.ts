import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const alertDialogVariants = cva('cn-alert-dialog group/alert-dialog-content outline-none', {
  variants: {
    size: {
      default: '',
      sm: '',
    },
  },
  defaultVariants: {
    size: 'default',
  },
})

// The mask behind an alert dialog. A marker, so the style decides how dark and blurred it is; the CDK
// takes one class per entry.
export const ALERT_DIALOG_BACKDROP_CLASSES = 'cn-alert-dialog-overlay'.split(' ').filter(Boolean)

export const alertDialogHeaderVariants = cva('cn-alert-dialog-header')

export const alertDialogTitleVariants = cva('cn-alert-dialog-title cn-font-heading')

export const alertDialogDescriptionVariants = cva('cn-alert-dialog-description')

export const alertDialogFooterVariants = cva('cn-alert-dialog-footer')

export const alertDialogMediaVariants = cva('cn-alert-dialog-media')

export type UiAlertDialogVariants = VariantProps<typeof alertDialogVariants>
export type UiAlertDialogSize = NonNullable<VariantProps<typeof alertDialogVariants>['size']>
