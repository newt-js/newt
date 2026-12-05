import { serveFrontend }     from '../../frontend/serve-frontend/serve-frontend'
import type { Handler }      from '../handler'
import { isAddress }         from '../is-address/is-address'
import type { Mount }        from '../mount'
import { proxyTo }           from '../proxy-to/proxy-to'
import type { ServeOptions } from '../serve-options'

/** Serves each frontend at its prefix: a built app's folder, or the server at its address, asked for it. */
export function frontendsOf(mounts: Mount[], csp: ServeOptions['csp'], { development = false } = {}): Handler {
  const served = mounts
    .map(({ prefix, app }) => {
      const folder = isAddress(app) ? undefined : serveFrontend(app, csp, prefix, { development })
      return { prefix, answer: folder ? (request: Request) => folder(request) : proxyTo(app) }
    })
    .sort((a, b) => b.prefix.length - a.prefix.length)
  return (request, server) => {
    const path = new URL(request.url).pathname
    const mount = served.find(({ prefix }) => path === prefix || path.startsWith(`${prefix}/`))
    return mount ? mount.answer(request, server) : new Response('Not found', { status: 404 })
  }
}
