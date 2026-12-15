import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const tableVariants = cva('cn-table', {
  variants: {
    variant: {
      default: '',
      striped: 'cn-table-variant-striped',
      bordered: 'cn-table-variant-bordered',
    },
    size: {
      default: '',
      compact: 'cn-table-size-compact',
      comfortable: 'cn-table-size-comfortable',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'default',
  },
})

export const tableHeaderVariants = cva('cn-table-header', {
  variants: {},
  defaultVariants: {},
})

export const tableBodyVariants = cva('cn-table-body', {
  variants: {},
  defaultVariants: {},
})

export const tableRowVariants = cva('cn-table-row', {
  variants: {},
  defaultVariants: {},
})

export const tableHeadVariants = cva('cn-table-head', {
  variants: {},
  defaultVariants: {},
})

export const tableCellVariants = cva('cn-table-cell', {
  variants: {},
  defaultVariants: {},
})

export const tableCaptionVariants = cva('cn-table-caption', {
  variants: {},
  defaultVariants: {},
})

export const tableFooterVariants = cva('cn-table-footer')

export type UiTableSize = NonNullable<VariantProps<typeof tableVariants>['size']>
export type UiTableVariant = NonNullable<VariantProps<typeof tableVariants>['variant']>
