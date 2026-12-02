import { stat } from 'node:fs/promises'
import { join } from 'node:path'

/** Where a page in development hears that its build changed, under its frontend's path. */
const EVENTS = '/__newt/live-reload'
/** The script that listens, as a file of its own, so the page's CSP lets it run. */
const SCRIPT = '/__newt/live-reload.js'
/** How often the build is looked at while a page listens. */
const EVERY_MS = 250

const scriptOf = (events: string) => `new EventSource(${JSON.stringify(events)}).onmessage = () => location.reload()\n`

/**
 * In development, a built frontend's pages reload themselves when it is built again, as `bun build --watch` does:
 * each page loads a script that listens, and is told when the folder's index.html changes. A build that empties the
 * folder first is fine: it is looked at, never watched.
 */
export function liveReload(folder: string, base = '') {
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
        return new Response(scriptOf(events), { headers: { 'content-type': 'text/javascript;charset=utf-8', 'cache-control': 'no-store' } })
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
