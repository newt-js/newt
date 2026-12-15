import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const tabContainerVariants = cva('cn-tabs-tab-container group/tabs', {
  variants: {
    orientation: {
      horizontal: 'cn-tabs-tab-container-orientation-horizontal',
      vertical: 'cn-tabs-tab-container-orientation-vertical',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

export const tabNavVariants = cva('cn-tabs-tab-nav group/tabs-list', {
  variants: {
    variant: {
      default: 'cn-tabs-tab-nav-variant-default',
      line: 'cn-tabs-tab-nav-variant-line',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export const tabButtonVariants = cva('cn-tabs-tab-button disabled:pointer-events-none [&_svg]:pointer-events-none')

export type UiTabVariants = VariantProps<typeof tabContainerVariants> & VariantProps<typeof tabNavVariants>
