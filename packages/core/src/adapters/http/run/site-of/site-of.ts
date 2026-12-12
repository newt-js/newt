import { envNameOf } from '../../../../application/data/env/env'
import type { Site } from '../../../../application/http/site/site'

/** A path as a prefix: it starts with /, and '/' is ''. */
function prefixOf(name: string, path: string): string {
  if (!path.startsWith('/')) {
    throw new Error(`${name} is ${path}: a path starts with /`)
  }
  return path.replace(/\/+$/, '')
}

/**
 * Where a context answers, by what is given, then by `.env`, `<CONTEXT>_HOST`, `<CONTEXT>_APP` and `<CONTEXT>_API`,
 * and else at /<context> and /<context>/api, at any host. At a host of its own, its app is at the root unless it says.
 */
export function siteOf(context: string, given: Partial<Site> = {}): Site {
  const env = envNameOf(context)
  const host = given.host ?? (Bun.env[`${env}_HOST`] || undefined)
  const app = given.app ?? (Bun.env[`${env}_APP`] || (host ? '/' : `/${context}`))
  const api = given.api ?? (Bun.env[`${env}_API`] || `/${context}/api`)
  return {
    ...(host ? { host: host.toLowerCase() } : {}),
    ...(given.subdomains ? { subdomains: true } : {}),
    app: prefixOf(`${env}_APP`, app),
    api: prefixOf(`${env}_API`, api),
  }
}
