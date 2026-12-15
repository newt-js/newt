import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const tooltipVariants = cva('cn-tooltip')
export type UiTooltipVariants = VariantProps<typeof tooltipVariants>

export const tooltipPositionVariants = cva('cn-tooltip-position', {
  variants: {
    side: {
      top: 'cn-tooltip-position-position-top',
      bottom: 'cn-tooltip-position-position-bottom',
      left: 'cn-tooltip-position-position-left',
      right: 'cn-tooltip-position-position-right',
    },
  },
})

export type UiTooltipPhysicalSide = NonNullable<VariantProps<typeof tooltipPositionVariants>['side']>
