import type { PageProps } from '../page/page'

/** A guard: nothing lets the request go on; a Response, such as a redirect to sign in, is the answer in its place. */
export type Guard = (props: PageProps) => Response | undefined | Promise<Response | undefined>

/** The guard a `guard.ts` gives as its default export: it guards every page in its folder and under it. */
export function guard(check: Guard): Guard {
  return check
}
