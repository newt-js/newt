import type { PageModules } from '../page/page'
import type { PageProps }   from '../page/page'

/** A guard: nothing lets the request go on; a Response, such as a redirect to sign in, is the answer in its place. */
export type Guard<Modules = PageModules> = (props: PageProps<Modules>) => Response | undefined | Promise<Response | undefined>

/** The guard a `guard.ts` gives as its default export: it guards every page in its folder and under it. */
export function guard<Modules = PageModules>(check: Guard<Modules>): Guard<Modules> {
  return check
}
