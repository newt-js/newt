import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const sidebarWrapperVariants = cva('cn-sidebar-wrapper group/sidebar-wrapper')

/** `collapsible="none"`: a plain, always-visible column. */
export const sidebarNoneVariants = cva('cn-sidebar-none')

/** The desktop wrapper. Carries `group` and `peer`, so it has to sit on the host element. */
export const sidebarRootVariants = cva('cn-sidebar-root group peer')

export const sidebarGapVariants = cva('cn-sidebar-gap', {
  variants: {
    variant: {
      sidebar: 'cn-sidebar-gap-variant-sidebar',
      floating: 'cn-sidebar-gap-variant-floating',
      inset: 'cn-sidebar-gap-variant-inset',
    },
  },
  defaultVariants: {
    variant: 'sidebar',
  },
})

export const sidebarContainerVariants = cva('cn-sidebar-container', {
  variants: {
    side: {
      left: 'cn-sidebar-container-side-left',
      right: 'cn-sidebar-container-side-right',
    },
    variant: {
      sidebar: 'cn-sidebar-container-variant-sidebar',
      floating: 'cn-sidebar-container-variant-floating',
      inset: 'cn-sidebar-container-variant-inset',
    },
  },
  defaultVariants: {
    side: 'left',
    variant: 'sidebar',
  },
})

export const sidebarInnerVariants = cva('cn-sidebar-inner')

/**
 * Mobile drawer. Both parts stay mounted and animate off `data-state`, so the drawer slides out as well as in;
 * `inert` keeps the closed drawer out of the tab order and the accessibility tree.
 */
export const sidebarMobileBackdropVariants = cva('cn-sidebar-mobile-backdrop')

export const sidebarMobileVariants = cva('cn-sidebar-mobile', {
  variants: {
    side: {
      left: 'cn-sidebar-mobile-side-left',
      right: 'cn-sidebar-mobile-side-right',
    },
  },
  defaultVariants: {
    side: 'left',
  },
})

// @ng-icons styles its svg with more specificity than `buttonVariants`' icon size, so the style sizes `ng-icon` with `!`.

export const sidebarTriggerVariants = cva('cn-sidebar-trigger')

export const sidebarRailVariants = cva('cn-sidebar-rail')

export const sidebarInsetVariants = cva('cn-sidebar-inset')

export const sidebarInputVariants = cva('cn-sidebar-input')

export const sidebarHeaderVariants = cva('cn-sidebar-header')

export const sidebarFooterVariants = cva('cn-sidebar-footer')

export const sidebarSeparatorVariants = cva('cn-sidebar-separator')

export const sidebarContentVariants = cva('cn-sidebar-content')

export const sidebarGroupVariants = cva('cn-sidebar-group')

export const sidebarGroupLabelVariants = cva('cn-sidebar-group-label outline-hidden [&_svg]:shrink-0')

export const sidebarGroupActionVariants = cva(
  // Increases the hit area of the button on mobile.
  'cn-sidebar-group-action outline-hidden [&_svg]:shrink-0',
)

export const sidebarGroupContentVariants = cva('cn-sidebar-group-content')

export const sidebarMenuVariants = cva('cn-sidebar-menu')

export const sidebarMenuItemVariants = cva('cn-sidebar-menu-item group/menu-item')

export const sidebarMenuButtonVariants = cva(
  'cn-sidebar-menu-button peer/menu-button outline-hidden disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'cn-sidebar-menu-button-variant-default',
        outline: 'cn-sidebar-menu-button-variant-outline',
      },
      size: {
        default: 'cn-sidebar-menu-button-size-default',
        sm: 'cn-sidebar-menu-button-size-sm',
        lg: 'cn-sidebar-menu-button-size-lg',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export const sidebarMenuActionVariants = cva(
  // Increases the hit area of the button on mobile.
  'cn-sidebar-menu-action outline-hidden [&_svg]:shrink-0',
  {
    variants: {
      showOnHover: {
        true: 'cn-sidebar-menu-action-show-on-hover-true',
        false: '',
      },
    },
    defaultVariants: {
      showOnHover: false,
    },
  },
)

export const sidebarMenuBadgeVariants = cva('cn-sidebar-menu-badge select-none')

export const sidebarMenuSkeletonVariants = cva('cn-sidebar-menu-skeleton')

export const sidebarMenuSubVariants = cva('cn-sidebar-menu-sub')

export const sidebarMenuSubItemVariants = cva('cn-sidebar-menu-sub-item group/menu-sub-item')

export const sidebarMenuSubButtonVariants = cva(
  'cn-sidebar-menu-sub-button outline-hidden disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:shrink-0',
  {
    variants: {
      size: {
        sm: 'cn-sidebar-menu-sub-button-size-sm',
        md: 'cn-sidebar-menu-sub-button-size-md',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
)

export type UiSidebarSide = NonNullable<VariantProps<typeof sidebarContainerVariants>['side']>
export type UiSidebarVariant = NonNullable<VariantProps<typeof sidebarContainerVariants>['variant']>
export type UiSidebarCollapsible = 'offcanvas' | 'icon' | 'none'
export type UiSidebarMenuButtonVariant = NonNullable<VariantProps<typeof sidebarMenuButtonVariants>['variant']>
export type UiSidebarMenuButtonSize = NonNullable<VariantProps<typeof sidebarMenuButtonVariants>['size']>
export type UiSidebarMenuSubButtonSize = NonNullable<
  VariantProps<typeof sidebarMenuSubButtonVariants>['size']
>
