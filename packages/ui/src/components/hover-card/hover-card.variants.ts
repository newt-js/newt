import type { VariantProps } from 'class-variance-authority'
import { cva }               from 'class-variance-authority'

export const hoverCardVariants = cva('cn-hover-card outline-none')

export type UiHoverCardVariants = VariantProps<typeof hoverCardVariants>
