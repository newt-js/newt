import { requestHost }     from '../../../../application/http/request/request-host/request-host'
import type { ServedSite } from '../served-contexts'

/** The sites a request is for: those at its host, with its port and without, or one level under; else those at none. */
export function sitesAt(sites: ServedSite[]): (request: Request) => { owned: boolean, sites: ServedSite[] } {
  const byHost = new Map<string, ServedSite[]>()
  for (const site of sites) {
    for (const host of site.hosts) {
      byHost.set(host, [...byHost.get(host) ?? [], site])
    }
  }
  const anywhere = sites.filter(site => site.hosts.length === 0)
  return request => {
    const host = requestHost(request)
    for (const each of host === null ? [] : [host, host.replace(/:\d+$/, '')]) {
      const found = [...byHost.get(each) ?? [], ...byHost.get(`*.${each.slice(each.indexOf('.') + 1)}`) ?? []]
      if (found.length > 0) return { owned: true, sites: found }
    }
    return { owned: false, sites: anywhere }
  }
}
