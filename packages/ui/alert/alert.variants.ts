import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const alertVariants = cva('cn-alert group/alert', {
  variants: {
    variant: {
      default: 'cn-alert-variant-default',
      destructive: 'cn-alert-variant-destructive',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export const alertIconVariants = cva('cn-alert-icon')

export const alertActionVariants = cva('cn-alert-action')

export const alertTitleVariants = cva('cn-alert-title')

export const alertDescriptionVariants = cva('cn-alert-description', {
  variants: {
    variant: {
      default: 'cn-alert-description-variant-default',
      destructive: '',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type UiAlertVariant = NonNullable<VariantProps<typeof alertVariants>['variant']>
