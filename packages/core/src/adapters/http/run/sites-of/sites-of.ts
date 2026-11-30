import type { ServedSite }   from '../../serve/served-contexts'
import type { ContextToRun } from '../run-contexts-options'
import { siteOfRun }         from '../site-of-run/site-of-run'

/**
 * Where serve answers each context. Two that answer at one path of one host stop it before anything starts; one under
 * the other is fine, as the longer path answers first.
 */
export function sitesOf(contexts: ContextToRun[]): ServedSite[] {
  const taken = new Map<string, string>()
  return contexts.map(each => {
    const { context, router, app } = each
    const site = siteOfRun(each)
    const hosts = site.host ? (site.subdomains ? [site.host, `*.${site.host}`] : [site.host]) : []
    const paths = [...router ? [site.api] : [], ...app ? [site.app] : []]
    for (const host of hosts.length > 0 ? hosts : ['']) {
      for (const path of paths) {
        const where = `${host}${path || '/'}`
        const owner = taken.get(where)
        if (owner) throw new Error(owner === context.name ? `${owner}'s app and its API both answer at ${where}` : `${owner} and ${context.name} both answer at ${where}`)
        taken.set(where, context.name)
      }
    }
    return { name: context.name, hosts, app: site.app, api: site.api, ...router ? { router } : {}, ...app ? { frontend: app } : {} }
  })
}
