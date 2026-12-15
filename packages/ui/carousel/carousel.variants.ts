import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const carouselVariants = cva('cn-carousel', {
  variants: {
    orientation: {
      horizontal: '',
      vertical: 'cn-carousel-orientation-vertical',
    },
    controls: {
      none: '',
      button: '',
      dot: '',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

export const carouselContentVariants = cva('cn-carousel-content', {
  variants: {
    orientation: {
      horizontal: 'cn-carousel-content-orientation-horizontal',
      vertical: 'cn-carousel-content-orientation-vertical',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

export const carouselItemVariants = cva('cn-carousel-item', {
  variants: {
    orientation: {
      horizontal: 'cn-carousel-item-orientation-horizontal',
      vertical: 'cn-carousel-item-orientation-vertical',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

export const carouselPreviousButtonVariants = cva('cn-carousel-previous-button touch-manipulation', {
  variants: {
    orientation: {
      horizontal: 'cn-carousel-previous-button-orientation-horizontal',
      vertical: 'cn-carousel-previous-button-orientation-vertical',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

export const carouselNextButtonVariants = cva('cn-carousel-next-button touch-manipulation', {
  variants: {
    orientation: {
      horizontal: 'cn-carousel-next-button-orientation-horizontal',
      vertical: 'cn-carousel-next-button-orientation-vertical',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

export type UiCarouselOrientation = NonNullable<VariantProps<typeof carouselVariants>['orientation']>
export type UiCarouselControls = NonNullable<VariantProps<typeof carouselVariants>['controls']>
