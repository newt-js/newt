import { answerOf }        from '../answer-of/answer-of'
import type { Handler }    from '../handler'
import type { ServedSite } from '../served-contexts'

const under = (path: string, prefix: string) => prefix === '' || path === prefix || path.startsWith(`${prefix}/`)

/**
 * The answer of the sites a request is for: a route of their APIs, or else, to a GET or a HEAD, the app at the longest
 * path it is under.
 */
export function answerAtSites(sites: ServedSite[], apps: Map<string, Handler>, request: Request, server: Bun.Server<undefined>): Promise<Response> | Response | null {
  const answered = answerOf(sites.flatMap(({ router }) => router ? [router] : []), request)
  if (answered) return answered
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const path = new URL(request.url).pathname
  const site = sites
    .filter(each => apps.has(each.name) && under(path, each.app))
    .sort((a, b) => b.app.length - a.app.length)[0]
  return site ? apps.get(site.name)!(request, server) : null
}
