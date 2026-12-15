import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const badgeVariants = cva('cn-badge [&>svg]:pointer-events-none', {
  variants: {
    variant: {
      default: 'cn-badge-variant-default',
      secondary: 'cn-badge-variant-secondary',
      destructive: 'cn-badge-variant-destructive',
      outline: 'cn-badge-variant-outline',
      ghost: 'cn-badge-variant-ghost',
      link: 'cn-badge-variant-link',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type UiBadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>
