import type { PageProps } from '../page/page'

/** A page open in a browser, as its live stream knows it: what it was given, and how to send it Datastar's events. */
export type LivePage = {
  /** Its path, under the pages' prefix, as the browser asked for it: `/contacts`. */
  path: string
  /** What it was painted with: its request, its params, who asks and its modules. */
  props: PageProps
  /** Sends it events, as `patchElements` and `patchSignals` write them, at once. */
  send: (...events: string[]) => void
}

/**
 * How often an open stream says it is still there, with an SSE comment the browser ignores: a server, or a proxy,
 * closes a connection that says nothing for a while. Bun's own wait is 10 seconds.
 */
export const HEARTBEAT_MS = 5_000

const open = new Set<LivePage>()

/** The pages open now, each with its live stream: those an event may paint again. */
export function livePages(): ReadonlySet<LivePage> {
  return open
}

/**
 * The live stream of a page open in a browser: an SSE that stays open, by which newt sends it what changes. It ends
 * when the page closes, as the browser cancels its request; and so does the page's place among the open ones.
 */
export function liveStream(path: string, props: PageProps): Response {
  const encoder = new TextEncoder()
  let close = () => {}
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string) => controller.enqueue(encoder.encode(text))
      const page: LivePage = { path, props, send: (...events) => write(events.join('')) }
      const beat = setInterval(() => write(':\n\n'), HEARTBEAT_MS)
      close = () => {
        if (!open.delete(page)) {
          return
        }
        clearInterval(beat)
        props.request.signal.removeEventListener('abort', close)
        try {
          controller.close()
        } catch {
          // Cancelled by the browser: already closed.
        }
      }
      open.add(page)
      props.request.signal.addEventListener('abort', close)
      // Said at once, so the browser has its headers and knows the stream is open.
      write(': live\n\n')
    },
    cancel() {
      close()
    },
  })
  return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' } })
}
