import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const dialogVariants = cva('cn-dialog outline-none')

// The mask behind a dialog. A marker, so the style decides how dark and blurred it is; the CDK takes
// one class per entry.
export const DIALOG_BACKDROP_CLASSES = 'cn-dialog-overlay'.split(' ').filter(Boolean)

export const dialogHeaderVariants = cva('cn-dialog-header')

export const dialogTitleVariants = cva('cn-dialog-title cn-font-heading')

export const dialogDescriptionVariants = cva('cn-dialog-description')

export const dialogFooterVariants = cva('cn-dialog-footer')

export type UiDialogVariants = VariantProps<typeof dialogVariants>
