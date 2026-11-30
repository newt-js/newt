import type { FrontendMount } from './serve-options'

/** A frontend where serve answers it. */
export type Mount = FrontendMount & { prefix: string }
