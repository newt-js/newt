import { buildApp }                   from '../../frontend/build-app/build-app'
import type { ContentSecurityPolicy } from '../../frontend/content-security-policy'
import { builtFrontends }             from '../built-frontends/built-frontends'
import type { Handler }               from '../handler'
import { isSourceApp }                from '../mount'
import { proxyTo }                    from '../proxy-to/proxy-to'
import type { ServedSite }            from '../served-contexts'
import { sourceFrontends }            from '../source-frontends/source-frontends'
import { withSiteMeta }               from '../with-site-meta/with-site-meta'

type Options = { development: boolean, csp: ContentSecurityPolicy | false | undefined, hiddenApps: string }

/**
 * How each context's app answers at its path. In development an HTML import is Bun's to serve, by its routes and
 * before any handler, so it hides under `hiddenApps` and the server asks it of itself: so it answers at its host
 * only, and its pages say where it is. In production it is built for its path, and served as a built app is.
 */
export function contextApps(sites: ServedSite[], { development, csp, hiddenApps }: Options): { routes: Record<string, Bun.HTMLBundle | Bun.BunFile>, answers: Map<string, Handler> } {
  const routes: Record<string, Bun.HTMLBundle | Bun.BunFile> = {}
  const answers = new Map<string, Handler>()
  for (const site of sites) {
    const { name, app: prefix, frontend } = site
    if (frontend === undefined) continue
    let answer: Handler
    if (development && isSourceApp(frontend)) {
      const hidden = `${hiddenApps}/${name}`
      Object.assign(routes, sourceFrontends([{ path: hidden, prefix: hidden, app: frontend }]))
      answer = (request, server) => {
        const url = new URL(request.url)
        url.pathname = `${hidden}${url.pathname.slice(prefix.length)}`
        return proxyTo(server.url.href)(new Request(url.href, request), server)
      }
    } else {
      const app = isSourceApp(frontend) ? buildApp(frontend, prefix) : frontend
      answer = builtFrontends([{ path: prefix || '/', prefix, app }], csp)
    }
    answers.set(name, withSiteMeta(answer, site))
  }
  return { routes, answers }
}
