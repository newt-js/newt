import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const buttonGroupVariants = cva('cn-button-group group/button-group', {
  variants: {
    orientation: {
      horizontal: 'cn-button-group-orientation-horizontal',
      vertical: 'cn-button-group-orientation-vertical',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})
export type UiButtonGroupVariants = VariantProps<typeof buttonGroupVariants>

export const buttonGroupSeparatorVariants = cva('cn-button-group-separator pointer-events-none select-none', {
  variants: {
    orientation: {
      horizontal: 'cn-button-group-separator-orientation-horizontal',
      vertical: 'cn-button-group-separator-orientation-vertical',
    },
  },
})

export const buttonGroupTextVariants = cva('cn-button-group-text [&_svg]:pointer-events-none')
