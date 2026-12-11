import type { Html } from '../html/html'

/** What may go between two tags: text, numbers, elements, lists of them, and nothing (null, undefined, booleans). */
export type Child = Html | string | number | bigint | boolean | null | undefined | Promise<Html> | Child[]
