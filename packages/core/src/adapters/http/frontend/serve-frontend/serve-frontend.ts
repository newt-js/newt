import { stat }                       from 'node:fs/promises'
import { join }                       from 'node:path'
// --------------------------------------------------------
import { compressedFiles }            from '../compressed-files/compressed-files'
import type { ContentSecurityPolicy } from '../content-security-policy'
import { fileAt }                     from '../file-at/file-at'
import { inlineScriptHashes }         from '../inline-script-hashes/inline-script-hashes'
import { policyOf }                   from '../policy-of/policy-of'

/** Every file is asked again, and kept while it is the same: newt does not know which names a build gave by content. */
const CACHE = 'no-cache'

/** A file's version, by its size and when it changed. */
const tagOf = async (file: Bun.BunFile) => {
  const { size, mtimeMs } = await stat(file.name!)
  return `W/"${size.toString(36)}-${Math.trunc(mtimeMs).toString(36)}"`
}

/**
 * Serves a built frontend's folder: a file that exists, and its page for any other address, under its CSP and
 * never in a frame; text gzipped; each with its ETag, so a browser asks again and gets a 304 when it did not change.
 */
export function serveFrontend(folder: string, csp?: ContentSecurityPolicy | false, base = '') {
  const index = Bun.file(join(folder, 'index.html'))
  const policies = new Map<string, { modified: number, policy: string }>()
  const policyHeadersOf = async (page: Bun.BunFile) => {
    const modified = (await stat(page.name!)).mtimeMs
    const known = policies.get(page.name!)
    const policy = known?.modified === modified ? known.policy : policyOf(csp, inlineScriptHashes(await page.text()))
    policies.set(page.name!, { modified, policy })
    return { 'x-frame-options': 'DENY', 'content-security-policy': policy }
  }

  const answer = compressedFiles()

  return async (request: Request): Promise<Response> => {
    if (!(await index.exists())) {
      return new Response('The frontend is not built: its folder has no index.html', { status: 503 })
    }
    const file = await fileAt(folder, new URL(request.url).pathname.slice(base.length) || '/') ?? index
    const etag = await tagOf(file)
    const own = file.type.startsWith('text/html') ? await policyHeadersOf(file) : {}
    const headers = { ...own, 'cache-control': CACHE, etag }
    if (request.headers.get('if-none-match') === etag) {
      return new Response(null, { status: 304, headers })
    }
    return answer(request, file, headers)
  }
}
