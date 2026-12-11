import type { UiKit } from '@newt-js/core/http'
import { dirname }    from 'node:path'
import { join }       from 'node:path'

/** Basecoat's CSS, compiled: no build of the app touches it. Only this package knows where it is. */
const BASECOAT = join(dirname(Bun.resolveSync('basecoat-css', import.meta.dir)), 'basecoat.cdn.min.css')

/**
 * The kit, as `pagesAt` takes it: its stylesheet, Basecoat's and its own, served before a context's own components'.
 * `pagesAt(folder, prefix, { ui: basecoat })`.
 */
export const basecoat: UiKit = {
  name: 'basecoat',
  styles: [BASECOAT, join(import.meta.dir, 'kit.css')],
}
