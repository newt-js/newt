import type { ContentSecurityPolicy } from '../../frontend/content-security-policy'
import { frontendsOf }                from '../frontends-of/frontends-of'
import type { Handler }               from '../handler'
import type { ServedSite }            from '../served-contexts'
import { withSiteMeta }               from '../with-site-meta/with-site-meta'

/** How each context's app answers at its path: its built folder, or its dev server, with pages that say where it is. */
export function contextApps(sites: ServedSite[], csp: ContentSecurityPolicy | false | undefined, { development = false } = {}): Map<string, Handler> {
  const answers = new Map<string, Handler>()
  for (const site of sites) {
    const { name, app: prefix, frontend } = site
    if (frontend === undefined) continue
    answers.set(name, withSiteMeta(frontendsOf([{ path: prefix || '/', prefix, app: frontend }], csp, { development }), site))
  }
  return answers
}
