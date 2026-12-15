import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

// The panel floats, inset from the viewport (`m-2` in the style) and rounded. The panel's exit
// transform adds that inset so the drawer still leaves the screen.
export const drawerVariants = cva('cn-drawer group/drawer pointer-events-auto outline-none select-none', {
  variants: {
    side: {
      top: 'cn-drawer-placement-top',
      right: 'cn-drawer-placement-right',
      bottom: 'cn-drawer-placement-bottom',
      left: 'cn-drawer-placement-left',
    },
    // A drawer with snap points is laid out at full height and translated, so it drops the cap
    // a plain vertical drawer has on its height.
    snapping: {
      true: '',
      false: '',
    },
  },
  compoundVariants: [
    { side: ['top', 'bottom'], snapping: false, class: 'max-h-[calc(100dvh-6rem)]' },
    { side: ['top', 'bottom'], snapping: true, class: 'h-dvh' },
  ],
  defaultVariants: {
    side: 'bottom',
    snapping: false,
  },
})

/** The grab strip. The style draws the pill as its `::after`, so the slot stays one element. */
export const drawerHandleVariants = cva('cn-drawer-handle', {
  variants: {
    side: {
      top: 'cn-drawer-handle-placement-top',
      right: 'cn-drawer-handle-placement-right',
      bottom: 'cn-drawer-handle-placement-bottom',
      left: 'cn-drawer-handle-placement-left',
    },
  },
  defaultVariants: {
    side: 'bottom',
  },
})

/** Everything the consumer projects, kept scrollable and clipped by the panel radius. */
export const drawerBodyVariants = cva('cn-drawer-body select-text')

export const drawerHeaderVariants = cva('cn-drawer-header')

export const drawerTitleVariants = cva('cn-drawer-title cn-font-heading')

export const drawerDescriptionVariants = cva('cn-drawer-description')

export const drawerFooterVariants = cva('cn-drawer-footer')

/** Mask classes handed to the CDK overlay backdrop. */
export const DRAWER_BACKDROP_CLASSES = [
  // The marker carries the mask (colour and blur) of the style; the CDK takes one class per entry.
  ...'cn-drawer-overlay'.split(' ').filter(Boolean),
  'transition-opacity',
  'duration-450',
  'ease-[cubic-bezier(0.32,0.72,0,1)]',
]

export type UiDrawerVariants = VariantProps<typeof drawerVariants>
export type UiDrawerSide = NonNullable<UiDrawerVariants['side']>
