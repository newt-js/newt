import type { ClassValue }     from 'clsx'
import { clsx }                from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

export type { ClassValue }

/**
 * `tailwind-merge`, told that in Tailwind v4 a font size and a line height do not conflict.
 *
 * Out of the box a later `text-xs` drops an earlier `leading-normal`. In v4 `text-xs` reads `--tw-leading`, which any
 * `leading-*` sets, so the leading must survive. `text-xs/relaxed`, a size that carries its leading, still conflicts.
 */
const twMerge = extendTailwindMerge({
  override: { conflictingClassGroups: { 'font-size': [] } },
})

/** Merges CVA variants with a consumer's `class` input, last write winning. */
export function mergeClasses(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
