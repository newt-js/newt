import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const resizableVariants = cva('cn-resizable', {
  variants: {
    layout: {
      horizontal: '',
      vertical: '',
    },
  },
  defaultVariants: {
    layout: 'horizontal',
  },
})

export const resizablePanelVariants = cva('cn-resizable-panel', {
  variants: {
    collapsed: {
      true: 'cn-resizable-panel-collapsed-true',
      false: '',
    },
  },
  defaultVariants: {
    collapsed: false,
  },
})

export const resizableHandleVariants = cva('cn-resizable-handle', {
  variants: {
    layout: {
      horizontal: 'cn-resizable-handle-layout-horizontal',
      vertical: 'cn-resizable-handle-layout-vertical',
    },
    disabled: {
      true: 'cn-resizable-handle-disabled-true pointer-events-none',
      false: '',
    },
  },
  defaultVariants: {
    disabled: false,
  },
})

export const resizableHandleIndicatorVariants = cva('cn-resizable-handle-indicator')

export type UiResizableLayout = NonNullable<VariantProps<typeof resizableVariants>['layout']>
