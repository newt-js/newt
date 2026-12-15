import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const navigationMenuVariants = cva('cn-navigation-menu group/navigation-menu')

export const navigationMenuListVariants = cva('cn-navigation-menu-list group')

export const navigationMenuItemVariants = cva('cn-navigation-menu-item')

export const navigationMenuTriggerVariants = cva(
  'cn-navigation-menu-trigger group/navigation-menu-trigger outline-none disabled:pointer-events-none data-disabled:pointer-events-none data-disabled:opacity-50',
)

export const navigationMenuTriggerIconVariants = cva('cn-navigation-menu-trigger-icon')

export const navigationMenuContentVariants = cva('cn-navigation-menu-content outline-none', {
  variants: {
    viewport: {
      true: '',
      // The overlay sits 8px off the trigger, and a pointer crossing that gap slowly would schedule the close before
      // it reaches the popup. An invisible collar covers the gap on every side, as submenus open sideways too.
      false: 'cn-navigation-menu-content-viewport-false',
    },
  },
  defaultVariants: {
    viewport: false,
  },
})

/**
 * Lives in an overlay pane anchored to the bar. The offset to the active trigger is an inline `translate`, and the
 * transition here makes it slide instead of jump. The top padding is the bridge the pointer crosses from the trigger.
 */
export const navigationMenuViewportWrapperVariants = cva('cn-navigation-menu-viewport-wrapper')

export const navigationMenuViewportVariants = cva('cn-navigation-menu-viewport outline-none')

export const navigationMenuLinkVariants = cva(
  'cn-navigation-menu-link select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:shrink-0',
  {
    variants: {
      inset: {
        true: 'cn-navigation-menu-link-inset-true',
        false: '',
      },
      variant: {
        default: '',
        destructive: 'cn-navigation-menu-link-variant-destructive',
      },
    },
    defaultVariants: {
      inset: false,
      variant: 'default',
    },
  },
)

export const navigationMenuIndicatorVariants = cva('cn-navigation-menu-indicator pointer-events-none')

export const navigationMenuSubmenuArrowVariants = cva('cn-navigation-menu-submenu-arrow')

export const navigationMenuLabelVariants = cva('cn-navigation-menu-label', {
  variants: {
    inset: {
      true: 'cn-navigation-menu-label-inset-true',
      false: '',
    },
  },
  defaultVariants: {
    inset: false,
  },
})

export const navigationMenuShortcutVariants = cva('cn-navigation-menu-shortcut')

export type UiNavigationMenuLinkVariant = NonNullable<VariantProps<typeof navigationMenuLinkVariants>['variant']>

/** Which edge of the active trigger the shared viewport lines up with. */
export type UiNavigationMenuAlign = 'start' | 'center' | 'end'
