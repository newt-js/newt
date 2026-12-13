import { stat }      from 'node:fs/promises'
import { join }      from 'node:path'
import { normalize } from 'node:path'

/** A page's Content-Security-Policy, by its directives: each given replaces newt's, and null leaves one out. */
export type ContentSecurityPolicy = Record<string, string[] | null>

/** newt's Content-Security-Policy for a built frontend's pages. */
export const CONTENT_SECURITY_POLICY: Readonly<Record<string, readonly string[]>> = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'font-src': ["'self'", 'data:'],
  'connect-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'frame-ancestors': ["'none'"],
}

/** Every file is asked again, and kept while it is the same: newt does not know which names a build gave by content. */
const CACHE = 'no-cache'

/** What gzip makes much smaller: text. Fonts, images and video come compressed already. */
const COMPRESSIBLE = /^(text\/|application\/(javascript|json|xml|manifest\+json)|image\/svg\+xml)/

/** Where a page in development hears that its build changed, under its frontend's path. */
const EVENTS = '/__newt/live-reload'
/** The script that listens, as a file of its own, so the page's CSP lets it run. */
const SCRIPT = '/__newt/live-reload.js'
/** How often the build is looked at while a page listens. */
const EVERY_MS = 250

/**
 * Serves a built frontend's folder: a file that exists, and its page for any other address, under its CSP and
 * never in a frame; text gzipped; each with its ETag, so a browser asks again and gets a 304 when it did not change.
 * In development, its pages reload themselves each time it is built again.
 */
export function serveFrontend(folder: string, csp?: ContentSecurityPolicy | false, base?: string, options?: { development?: boolean, fallback?: true }): (request: Request) => Promise<Response>
/**
 * Without its fallback, a folder of files as they are: a file that exists, the index.html of a folder asked for by
 * its path with a / at its end, a 301 to that path for one asked without it, or null; never a dotfile but in
 * `.well-known/`, and never reloaded.
 */
export function serveFrontend(folder: string, csp: ContentSecurityPolicy | false | undefined, base: string, options: { fallback: false }): (request: Request) => Promise<Response | null>
export function serveFrontend(folder: string, csp?: ContentSecurityPolicy | false, base = '', { development = false, fallback = true }: { development?: boolean, fallback?: boolean } = {}) {
  const index = Bun.file(join(folder, 'index.html'))
  // A page's policy and a file's gzip are made once, and again only when it changes.
  const policies = new Map<string, { modified: number, policy: string }>()
  const gzipped = new Map<string, { modified: number, bytes: Uint8Array<ArrayBuffer> }>()
  const reload = development && fallback ? liveReload(folder, base) : null

  return async (request: Request): Promise<Response | null> => {
    const reloading = await reload?.answer(request)
    if (reloading) {
      return reloading
    }
    const url = new URL(request.url)
    const pathname = url.pathname.slice(base.length) || '/'
    if (!fallback) {
      const found = await fileAt(folder, pathname.endsWith('/') ? `${pathname}index.html` : pathname, { wellKnown: true })
      if (found) return answerWith(found, request)
      // A folder asked for without its /: there, its page's relative links would miss. Only a path as plain as it is
      // asked for moves, to a Location made from its own segments under the base: never another host.
      const plain = pathname.endsWith('/') ? null : plainPath(pathname)
      const folderPage = plain === null ? null : await fileAt(folder, `${plain}/index.html`, { wellKnown: true })
      return folderPage ? new Response(null, { status: 301, headers: { location: `${base}${plain}/${url.search}` } }) : null
    }
    if (!(await index.exists())) {
      return new Response('The frontend is not built: its folder has no index.html', { status: 503 })
    }
    return answerWith(await fileAt(folder, pathname) ?? index, request)
  }

  async function answerWith(file: Bun.BunFile, request: Request): Promise<Response> {
    const { size, mtimeMs: modified } = await stat(file.name!)
    const etag = `W/"${size.toString(36)}-${Math.trunc(modified).toString(36)}"`
    const page = file.type.startsWith('text/html')
    const headers: Record<string, string> = { 'cache-control': CACHE, etag }
    if (page) {
      const known = policies.get(file.name!)
      const policy = known?.modified === modified ? known.policy : policyOf(csp, await file.text())
      policies.set(file.name!, { modified, policy })
      Object.assign(headers, { 'x-frame-options': 'DENY', 'content-security-policy': policy })
    }
    if (request.headers.get('if-none-match') === etag) {
      return new Response(null, { status: 304, headers })
    }
    if (reload && page) {
      return new Response((await file.text()).replace('</head>', `${reload.tag}</head>`), { headers: { ...headers, 'content-type': file.type } })
    }
    if (!COMPRESSIBLE.test(file.type)) {
      return new Response(file, { headers })
    }
    headers.vary = 'accept-encoding'
    if (!takesGzip(request.headers.get('accept-encoding'))) {
      return new Response(file, { headers })
    }
    let entry = gzipped.get(file.name!)
    if (entry?.modified !== modified) {
      entry = { modified, bytes: Bun.gzipSync(await file.bytes()) }
      gzipped.set(file.name!, entry)
    }
    return new Response(entry.bytes, { headers: { ...headers, 'content-type': file.type, 'content-encoding': 'gzip' } })
  }
}

/** Whether an Accept-Encoding takes gzip: named, and not with q=0. */
export function takesGzip(header: string | null): boolean {
  return (header ?? '').split(',').some((each) => {
    const [coding, ...parameters] = each.split(';').map(part => part.trim().toLowerCase())
    const q = parameters.find(part => part.startsWith('q='))
    return coding === 'gzip' && (q === undefined || Number(q.slice(2)) > 0)
  })
}

/**
 * A path as it is, its segments decoded and encoded again: null for one that does not say the same so, with an empty
 * segment, a `.` or `..`, an encoded `/` or a `\`, which a Location could take to another host.
 */
function plainPath(pathname: string): string | null {
  try {
    if (!pathname.startsWith('/') || /%2f|%5c|\\/i.test(pathname)) return null
    const segments = pathname.slice(1).split('/').map(decodeURIComponent)
    if (segments.some(segment => segment === '' || segment === '.' || segment === '..' || segment.includes('\0'))) return null
    return `/${segments.map(encodeURIComponent).join('/')}`
  } catch {
    return null
  }
}

/**
 * The file a request's path names in a built frontend's folder; none for a path that leaves it, or a dotfile or a file
 * in a dot-folder, `.env` or `.git`, but, when told, in a `.well-known/` at its root.
 */
async function fileAt(folder: string, pathname: string, { wellKnown = false } = {}): Promise<Bun.BunFile | null> {
  try {
    const path = normalize(decodeURIComponent(pathname))
    const segments = path.split('/').slice(1)
    const hidden = segments.some((segment, i) => segment.startsWith('.') && !(wellKnown && i === 0 && segment === '.well-known'))
    if (path === '/' || path.includes('\0') || hidden) {
      return null
    }
    const file = Bun.file(join(folder, path))
    return (await file.exists()) ? file : null
  } catch {
    return null
  }
}

/**
 * A page's policy: newt's, or what it is told over it, whose script-src lets the page's inline scripts run by their
 * hashes, each as it is written between its tags. False is no policy, but that no page is framed.
 */
function policyOf(own: ContentSecurityPolicy | false | undefined, html: string): string {
  if (own === false) {
    return "frame-ancestors 'none'"
  }
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\ssrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => match[1]!)
    .filter(script => script.trim().length > 0)
    .map(script => `'sha256-${new Bun.CryptoHasher('sha256').update(script).digest('base64')}'`)
  const directives: Record<string, readonly string[] | null> = { ...CONTENT_SECURITY_POLICY, ...own }
  if (directives['script-src'] && inlineScripts.length > 0) {
    directives['script-src'] = [...directives['script-src'], ...inlineScripts]
  }
  return Object.entries(directives)
    .filter((entry): entry is [string, readonly string[]] => entry[1] !== null)
    .map(([name, sources]) => [name, ...sources].join(' '))
    .join('; ')
}

/**
 * In development, a built frontend's pages reload themselves when it is built again, as `bun build --watch` does:
 * each page loads a script that listens, and is told when the folder's index.html changes. A build that empties the
 * folder first is fine: it is looked at, never watched.
 */
function liveReload(folder: string, base: string) {
  const events = `${base}${EVENTS}`
  const script = `${base}${SCRIPT}`
  const listeners = new Set<() => void>()
  let built: number | null = null
  let timer: ReturnType<typeof setInterval> | null = null

  const builtAt = () => stat(join(folder, 'index.html')).then(found => found.mtimeMs, () => null)
  const look = async () => {
    const now = await builtAt()
    if (now === null || now === built) return
    built = now
    for (const tell of listeners) tell()
  }
  const listen = (tell: () => void) => {
    listeners.add(tell)
    timer ??= setInterval(() => void look(), EVERY_MS)
    return () => {
      listeners.delete(tell)
      if (listeners.size === 0 && timer) {
        clearInterval(timer)
        timer = null
      }
    }
  }

  return {
    /** The tag a page gets, before its `</head>`. */
    tag: `<script src="${script}"></script>`,
    /** Its own two addresses; null for any other. */
    async answer(request: Request): Promise<Response | null> {
      const path = new URL(request.url).pathname
      if (path === script) {
        const listening = `new EventSource(${JSON.stringify(events)}).onmessage = () => location.reload()\n`
        return new Response(listening, { headers: { 'content-type': 'text/javascript;charset=utf-8', 'cache-control': 'no-store' } })
      }
      if (path !== events) return null
      built ??= await builtAt()
      let stop = () => {}
      const stream = new ReadableStream<string>({
        start(controller) {
          stop = listen(() => controller.enqueue('data: reload\n\n'))
          request.signal.addEventListener('abort', () => stop())
        },
        cancel: () => stop(),
      })
      return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store' } })
    },
  }
}
