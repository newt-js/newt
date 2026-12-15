import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const switchVariants = cva('cn-switch peer outline-none disabled:opacity-50', {
  variants: {
    size: {
      default: 'cn-switch-size-default',
      sm: 'cn-switch-size-sm',
    },
  },
  defaultVariants: {
    size: 'default',
  },
})

export type UiSwitchSize = NonNullable<VariantProps<typeof switchVariants>['size']>
