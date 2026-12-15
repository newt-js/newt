import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const bubbleGroupVariants = cva('cn-bubble-group')

export const bubbleVariants = cva('cn-bubble group/bubble', {
  variants: {
    variant: {
      default: 'cn-bubble-variant-default',
      secondary: 'cn-bubble-variant-secondary',
      muted: 'cn-bubble-variant-muted',
      tinted: 'cn-bubble-variant-tinted',
      outline: 'cn-bubble-variant-outline',
      ghost: 'cn-bubble-variant-ghost',
      destructive: 'cn-bubble-variant-destructive',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export const bubbleContentVariants = cva('cn-bubble-content')

export const bubbleReactionsVariants = cva('cn-bubble-reactions', {
  variants: {
    side: {
      top: 'cn-bubble-reactions-side-top',
      bottom: 'cn-bubble-reactions-side-bottom',
    },
    align: {
      start: 'cn-bubble-reactions-align-start',
      end: 'cn-bubble-reactions-align-end',
    },
  },
  defaultVariants: {
    side: 'bottom',
    align: 'end',
  },
})

export type UiBubbleVariant = NonNullable<VariantProps<typeof bubbleVariants>['variant']>
export type UiBubbleAlign = 'start' | 'end'
export type UiBubbleReactionsSide = NonNullable<VariantProps<typeof bubbleReactionsVariants>['side']>
export type UiBubbleReactionsAlign = NonNullable<VariantProps<typeof bubbleReactionsVariants>['align']>
