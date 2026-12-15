import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const skeletonVariants = cva('cn-skeleton')
export type UiSkeletonVariants = VariantProps<typeof skeletonVariants>
