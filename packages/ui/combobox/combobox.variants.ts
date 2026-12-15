import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const comboboxVariants = cva('cn-combobox group/combobox', {
  variants: {
    width: {
      default: 'cn-combobox-width-default',
      sm: 'cn-combobox-width-sm',
      md: 'cn-combobox-width-md',
      lg: 'cn-combobox-width-lg',
      full: 'cn-combobox-width-full',
    },
  },
  defaultVariants: {
    width: 'default',
  },
})

export const comboboxValueVariants = cva('cn-combobox-value')

/**
 * `contents` keeps the host out of the layout, so the inner `ui-input-group` acts as a direct child of what wraps
 * the input: the root or, in popup mode, the popup, whose `*:data-[slot=input-group]:*` rules need that.
 */

export const comboboxInputHostVariants = cva('cn-combobox-input-host')

export const comboboxInputGroupVariants = cva('cn-combobox-input-group')

export const comboboxTriggerVariants = cva('cn-combobox-trigger', {
  variants: {
    /** A standalone trigger lives outside a `ui-input-group`, so the input-group-only rules do not apply. */
    standalone: {
      false: 'cn-combobox-trigger-standalone-false',
      true: '',
    },
  },
  defaultVariants: {
    standalone: false,
  },
})

export const comboboxClearVariants = cva('')

export const comboboxContentVariants = cva(
  'cn-combobox-content cn-menu-target cn-menu-translucent group/combobox-content',
)

export const comboboxListVariants = cva('cn-combobox-list')

export const comboboxItemVariants = cva(
  'cn-combobox-item outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: '',
        destructive: 'cn-combobox-item-variant-destructive',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

export const comboboxItemIndicatorVariants = cva('cn-combobox-item-indicator')

export const comboboxGroupVariants = cva('cn-combobox-group')

export const comboboxLabelVariants = cva('cn-combobox-label')

export const comboboxEmptyVariants = cva('cn-combobox-empty')

export const comboboxSeparatorVariants = cva('cn-combobox-separator')

export const comboboxChipsVariants = cva('cn-combobox-chips')

export const comboboxChipVariants = cva('cn-combobox-chip')

export const comboboxChipRemoveVariants = cva('cn-combobox-chip-remove')

export const comboboxChipsInputVariants = cva('cn-combobox-chips-input outline-none')

export type UiComboboxWidth = NonNullable<VariantProps<typeof comboboxVariants>['width']>
export type UiComboboxItemVariant = NonNullable<VariantProps<typeof comboboxItemVariants>['variant']>
export type UiComboboxTriggerStandalone = NonNullable<
  VariantProps<typeof comboboxTriggerVariants>['standalone']
>
