import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const buttonVariants = cva(
  'cn-button group/button outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'cn-button-variant-default',
        destructive: 'cn-button-variant-destructive',
        outline: 'cn-button-variant-outline',
        secondary: 'cn-button-variant-secondary',
        ghost: 'cn-button-variant-ghost',
        link: 'cn-button-variant-link',
      },
      size: {
        default: 'cn-button-size-default',
        xs: 'cn-button-size-xs',
        sm: 'cn-button-size-sm',
        lg: 'cn-button-size-lg',
        icon: 'cn-button-size-icon',
        'icon-xs': 'cn-button-size-icon-xs',
        'icon-sm': 'cn-button-size-icon-sm',
        'icon-lg': 'cn-button-size-icon-lg',
      },
      shape: {
        default: 'cn-button-shape-default',
        circle: 'cn-button-shape-circle',
        square: 'cn-button-shape-square',
      },
      loading: {
        true: 'cn-button-loading-true pointer-events-none',
      },
      disabled: {
        true: 'cn-button-disabled-true pointer-events-none',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      shape: 'default',
    },
  },
)
export type UiButtonShape = NonNullable<VariantProps<typeof buttonVariants>['shape']>
export type UiButtonSize = NonNullable<VariantProps<typeof buttonVariants>['size']>
export type UiButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>
