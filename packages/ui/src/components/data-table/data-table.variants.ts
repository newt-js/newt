import { cva } from 'class-variance-authority'

export const dataTableVariants = cva('block w-full overflow-hidden cn-data-table')

export const dataTableBodyVariants = cva('transition-opacity', {
  variants: {
    loading: {
      true: 'pointer-events-none opacity-60',
      false: '',
    },
  },
  defaultVariants: {
    loading: false,
  },
})

/**
 * Pinned columns stick while the rest scrolls, so they need a solid background. The row's hover and
 * selected tints are mixed into it, because a translucent tint would let the scrolled cells show through.
 */
const pinnedVariants = {
  pinned: {
    none: '',
    start:
      'sticky z-10 bg-background group-hover/row:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] group-data-[state=selected]/row:bg-muted',
    end: 'sticky z-10 bg-background group-hover/row:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-background))] group-data-[state=selected]/row:bg-muted',
  },
  edge: {
    true: '',
    false: '',
  },
}

const pinnedEdgeVariants = [
  { pinned: 'start' as const, edge: true, class: 'border-e' },
  { pinned: 'end' as const, edge: true, class: 'border-s' },
]

export const dataTableHeadVariants = cva('relative', {
  variants: pinnedVariants,
  compoundVariants: pinnedEdgeVariants,
  defaultVariants: { pinned: 'none', edge: false },
})

export const dataTableCellVariants = cva('', {
  variants: pinnedVariants,
  compoundVariants: pinnedEdgeVariants,
  defaultVariants: { pinned: 'none', edge: false },
})

export const dataTableResizeHandleVariants = cva(
  'absolute inset-y-0 end-0 z-1 w-1 cursor-col-resize touch-none bg-border opacity-0 select-none hover:opacity-100 data-resizing:bg-primary data-resizing:opacity-100',
)

export const dataTableEmptyVariants = cva('cn-data-table-empty text-center')

export const dataTableColumnHeaderVariants = cva('cn-data-table-column-header flex items-center')

/** A size container: the controls that fit follow the width the table has, not the viewport's. */
export const dataTablePaginationVariants = cva('@container block')

export const dataTableViewOptionsVariants = cva('ms-auto hidden cn-data-table-view-options lg:flex')
