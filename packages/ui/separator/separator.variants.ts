import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const separatorVariants = cva('cn-separator', {
  variants: {
    orientation: {
      horizontal: '',
      vertical: '',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

export type UiSeparatorVariants = VariantProps<typeof separatorVariants>
