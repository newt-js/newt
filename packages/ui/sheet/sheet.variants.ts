import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const sheetVariants = cva('cn-sheet outline-none', {
  variants: {
    side: {
      top: 'cn-sheet-side-top',
      right: 'cn-sheet-side-right',
      bottom: 'cn-sheet-side-bottom',
      left: 'cn-sheet-side-left',
    },
    size: {
      default: '',
      sm: '',
      lg: '',
      // Dimensions come from width/height as inline styles.
      custom: '',
    },
  },
  compoundVariants: [
    {
      side: ['left', 'right'],
      size: 'default',
      class: 'sm:max-w-sm',
    },
    {
      side: ['left', 'right'],
      size: 'sm',
      class: 'w-1/2 sm:max-w-xs',
    },
    {
      side: ['left', 'right'],
      size: 'lg',
      class: 'w-full sm:max-w-lg',
    },
    {
      side: ['top', 'bottom'],
      size: 'sm',
      class: 'h-1/3',
    },
    {
      side: ['top', 'bottom'],
      size: 'lg',
      class: 'h-3/4',
    },
  ],
  defaultVariants: {
    side: 'right',
    size: 'default',
  },
})

// The mask behind a sheet. A marker, so the style decides how dark and blurred it is; the CDK takes
// one class per entry.
export const SHEET_BACKDROP_CLASSES = 'cn-sheet-overlay'.split(' ').filter(Boolean)

export const sheetHeaderVariants = cva('cn-sheet-header')

export const sheetTitleVariants = cva('cn-sheet-title cn-font-heading')

export const sheetDescriptionVariants = cva('cn-sheet-description')

export const sheetFooterVariants = cva('cn-sheet-footer')

export type UiSheetVariants = VariantProps<typeof sheetVariants>
