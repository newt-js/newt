import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'
// --------------------------------------------------------
import type { UiButtonSize } from '../button/button.variants'

// The width lives on the host and the trigger is `w-full`, so a `class` on `<ui-date-picker>`, or a field around it,
// sizes the whole thing.
export const datePickerVariants = cva('cn-date-picker')

// Height, colors and focus ring come from `<button ui-button>`; only the difference lives here.
export const datePickerTriggerVariants = cva('cn-date-picker-trigger', {
  variants: {
    icon: {
      chevron: 'cn-date-picker-trigger-icon-chevron',
      calendar: 'cn-date-picker-trigger-icon-calendar',
      none: 'cn-date-picker-trigger-icon-none',
    },
  },
  defaultVariants: {
    icon: 'chevron',
  },
})

export type UiDatePickerIcon = NonNullable<VariantProps<typeof datePickerTriggerVariants>['icon']>

/** The date picker exposes the height scale of the button, minus the icon-only sizes. */
export type UiDatePickerSize = Extract<UiButtonSize, 'xs' | 'sm' | 'default' | 'lg'>
