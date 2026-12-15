import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'
// --------------------------------------------------------
import { mergeClasses }      from '../../utils'

export const avatarVariants = cva('cn-avatar group/avatar select-none', {
  variants: {
    size: {
      sm: 'cn-avatar-size-sm',
      default: 'cn-avatar-size-default',
      lg: 'cn-avatar-size-lg',
    },
  },
  defaultVariants: {
    size: 'default',
  },
})

export const fallbackVariants = cva('cn-avatar-fallback')

export const imageVariants = cva('cn-avatar-image', {
  variants: {
    size: {
      sm: '',
      default: '',
      lg: '',
    },
  },
  defaultVariants: {
    size: 'default',
  },
})

export const avatarBadgeVariants = mergeClasses(
  'absolute end-0 bottom-0 z-10 inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground bg-blend-color ring-2 ring-background select-none',
  'group-data-[size=sm]/avatar:size-2 group-data-[size=sm]/avatar:[&>svg]:hidden',
  'group-data-[size=default]/avatar:size-2.5 group-data-[size=default]/avatar:[&>svg]:size-2',
  'group-data-[size=lg]/avatar:size-3 group-data-[size=lg]/avatar:[&>svg]:size-2',
)

export const avatarGroupVariants = cva('cn-avatar-group group/avatar-group', {
  variants: {
    orientation: {
      horizontal: 'cn-avatar-group-orientation-horizontal',
      vertical: 'cn-avatar-group-orientation-vertical',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
})

// The "+N" chip carries `data-slot="avatar"`, so the group's ring and spacing rules apply to it too.
export const avatarGroupCountVariants = cva('cn-avatar-group-count select-none', {
  variants: {
    size: {
      sm: 'cn-avatar-group-count-size-sm',
      default: 'cn-avatar-group-count-size-default',
      lg: 'cn-avatar-group-count-size-lg',
    },
  },
  defaultVariants: {
    size: 'default',
  },
})

export type UiAvatarSize = NonNullable<VariantProps<typeof avatarVariants>['size']>
export type UiAvatarGroupOrientation = NonNullable<VariantProps<typeof avatarGroupVariants>['orientation']>
