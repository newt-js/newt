import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const markerVariants = cva('cn-marker group/marker', {
  variants: {
    variant: {
      default: '',
      border: 'cn-marker-variant-border',
      separator: 'cn-marker-variant-separator',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export const markerIconVariants = cva('cn-marker-icon')

export const markerContentVariants = cva('cn-marker-content')

export type UiMarkerVariant = NonNullable<VariantProps<typeof markerVariants>['variant']>
