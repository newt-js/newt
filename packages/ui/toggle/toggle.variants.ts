import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const toggleVariants = cva(
  'cn-toggle group/toggle outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'cn-toggle-variant-default',
        outline: 'cn-toggle-variant-outline',
      },
      size: {
        default: 'cn-toggle-size-default',
        sm: 'cn-toggle-size-sm',
        lg: 'cn-toggle-size-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)
export type UiToggleVariant = NonNullable<VariantProps<typeof toggleVariants>['variant']>
export type UiToggleSize = NonNullable<VariantProps<typeof toggleVariants>['size']>
