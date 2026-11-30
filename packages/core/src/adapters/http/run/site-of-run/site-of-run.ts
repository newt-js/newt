import type { ContextToRun } from '../run-contexts-options'
import type { Site }         from '../site'

/** A context's site, or /<context> and /<context>/api at any host when it gives none. */
export function siteOfRun({ context, site }: ContextToRun): Site {
  return site ?? { app: `/${context.name}`, api: `/${context.name}/api` }
}
