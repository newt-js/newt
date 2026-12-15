import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const breadcrumbVariants = cva('cn-breadcrumb', {
  variants: {
    size: {
      sm: 'cn-breadcrumb-size-sm',
      md: 'cn-breadcrumb-size-md',
      lg: 'cn-breadcrumb-size-lg',
    },
  },
  defaultVariants: {
    size: 'md',
  },
})
export type UiBreadcrumbSize = NonNullable<VariantProps<typeof breadcrumbVariants>['size']>

export const breadcrumbListVariants = cva('cn-breadcrumb-list', {
  variants: {
    align: {
      start: 'cn-breadcrumb-list-align-start',
      center: 'cn-breadcrumb-list-align-center',
      end: 'cn-breadcrumb-list-align-end',
    },
    wrap: {
      wrap: 'cn-breadcrumb-list-wrap-wrap',
      nowrap: 'cn-breadcrumb-list-wrap-nowrap',
    },
  },
  defaultVariants: {
    align: 'start',
    wrap: 'wrap',
  },
})
export type UiBreadcrumbAlign = NonNullable<VariantProps<typeof breadcrumbListVariants>['align']>
export type UiBreadcrumbWrap = NonNullable<VariantProps<typeof breadcrumbListVariants>['wrap']>

export const breadcrumbItemVariants = cva('cn-breadcrumb-item')
export type UiBreadcrumbItemVariants = VariantProps<typeof breadcrumbItemVariants>

export const breadcrumbLinkVariants = cva('cn-breadcrumb-link')
export type UiBreadcrumbLinkVariants = VariantProps<typeof breadcrumbLinkVariants>

export const breadcrumbPageVariants = cva('cn-breadcrumb-page')
export type UiBreadcrumbPageVariants = VariantProps<typeof breadcrumbPageVariants>

export const breadcrumbSeparatorVariants = cva('cn-breadcrumb-separator')
export type UiBreadcrumbSeparatorVariants = VariantProps<typeof breadcrumbSeparatorVariants>

export const breadcrumbEllipsisVariants = cva('cn-breadcrumb-ellipsis', {
  variants: {
    color: {
      muted: 'cn-breadcrumb-ellipsis-color-muted',
      strong: 'cn-breadcrumb-ellipsis-color-strong',
    },
  },
  defaultVariants: {
    color: 'muted',
  },
})
export type UiBreadcrumbEllipsisColor = NonNullable<
  VariantProps<typeof breadcrumbEllipsisVariants>['color']
>
