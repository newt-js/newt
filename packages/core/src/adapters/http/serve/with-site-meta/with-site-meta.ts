import { clientIps }       from '../../../../application/http/request/client-ip/client-ips'
import { requestHosts }    from '../../../../application/http/request/request-host/request-hosts'
import type { Handler }    from '../handler'
import type { ServedSite } from '../served-contexts'

const escaped = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

/** The request, asking for its answer as it is: a page is rewritten, which a gzipped one cannot be. */
function uncompressed(request: Request): Request {
  const headers = new Headers(request.headers)
  headers.delete('accept-encoding')
  const inner = new Request(request, { headers })
  for (const noted of [clientIps, requestHosts]) {
    const value = noted.get(request)
    if (value !== undefined) noted.set(inner, value)
  }
  return inner
}

/**
 * A context's app, whose pages say where it is: `<meta name="newt:app">` with its path, '' for the root, and
 * `<meta name="newt:api">` with its API's, so the frontend never guesses them.
 */
export function withSiteMeta(answer: Handler, site: Pick<ServedSite, 'app' | 'api'>): Handler {
  const meta = `<meta name="newt:app" content="${escaped(site.app)}"><meta name="newt:api" content="${escaped(site.api)}">`
  return async (request, server) => {
    const page = /\btext\/html\b/.test(request.headers.get('accept') ?? '')
    const response = await answer(page ? uncompressed(request) : request, server)
    const html = response.headers.get('content-type')?.startsWith('text/html') && !response.headers.has('content-encoding')
    if (!html) return response
    const headers = new Headers(response.headers)
    headers.delete('content-length')
    const rewriter = new HTMLRewriter().on('head', { element: head => void head.prepend(meta, { html: true }) })
    return new Response(await rewriter.transform(response).text(), { status: response.status, statusText: response.statusText, headers })
  }
}
