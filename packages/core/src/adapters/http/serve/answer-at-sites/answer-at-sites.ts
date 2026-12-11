import { answerOf }        from '../answer-of/answer-of'
import type { ServedSite } from '../served-contexts'

/** The answer of the sites a request is for: a route of their APIs or of their pages, or null when none answers it. */
export function answerAtSites(sites: ServedSite[], request: Request): Promise<Response> | null {
  return answerOf(sites.flatMap(({ router, pages }) => [...router ? [router] : [], ...pages ? [pages] : []]), request)
}
