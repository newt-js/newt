import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const accordionVariants = cva('cn-accordion')

export const accordionItemVariants = cva('cn-accordion-item', {
  variants: {},
  defaultVariants: {},
})

export const accordionTriggerVariants = cva(
  'cn-accordion-trigger group border border-transparent outline-none disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {},
    defaultVariants: {},
  },
)

export const accordionContentVariants = cva('cn-accordion-content', {
  variants: {
    isOpen: {
      true: 'cn-accordion-content-is-open-true',
      false: 'cn-accordion-content-is-open-false',
    },
  },
  defaultVariants: {
    isOpen: false,
  },
})

export type UiAccordionVariants = VariantProps<typeof accordionVariants>
export type UiAccordionItemVariants = VariantProps<typeof accordionItemVariants>
export type UiAccordionTriggerVariants = VariantProps<typeof accordionTriggerVariants>
export type UiAccordionContentVariants = VariantProps<typeof accordionContentVariants>
