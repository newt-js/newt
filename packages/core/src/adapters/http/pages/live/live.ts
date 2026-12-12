import type { Repaint }   from '../datastar-events/datastar-events'
import { repaintRegions } from '../datastar-events/datastar-events'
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

/** The pages of one `pagesAt` open now, each with its live stream: those its regions are painted again in. */
export class LivePages {

  private readonly open = new Set<LivePage>()

  private readonly toRepaint = new Map<LivePage, Map<string, Repaint>>()

  /** The pages open now. */
  all(): ReadonlySet<LivePage> {
    return this.open
  }

  /**
   * The live stream of a page open in a browser: an SSE that stays open, by which newt sends it what changes. It ends
   * when the page closes, as the browser cancels its request; and so does the page's place among the open ones.
   */
  stream(path: string, props: PageProps): Response {
    const encoder = new TextEncoder()
    const { open } = this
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

  /**
   * Has the open pages paint this region again, those that show it: every one, or those it says, each as it says, with
   * `true` the region whole, with a key the item of it with that key alone, and with nothing none of it. Those asked
   * for at once, as the events of one change, are sent together, once to each page, each one once.
   */
  repaint(region: string, which: (page: LivePage) => boolean | string | null | undefined = () => true): void {
    if (this.toRepaint.size === 0) {
      queueMicrotask(() => {
        const pending = [...this.toRepaint]
        this.toRepaint.clear()
        for (const [page, repaints] of pending) {
          if (this.open.has(page)) {
            page.send(repaintRegions([...repaints.values()]))
          }
        }
      })
    }
    for (const page of this.open) {
      let said: ReturnType<typeof which>
      try {
        said = which(page)
      } catch {
        // What says which pages failed for this one: it paints the region whole, which it asks for as who has it open.
        said = true
      }
      if (said === false || said === null || said === undefined) {
        continue
      }
      const repaints = this.toRepaint.get(page) ?? new Map<string, Repaint>()
      this.toRepaint.set(page, repaints)
      if (said === true || !ITEM_KEY.test(said)) {
        // The region whole: its items, any of them, are in it.
        for (const [id, told] of repaints) {
          if (told.region === region && told.key !== undefined) {
            repaints.delete(id)
          }
        }
        if (!repaints.has(region)) {
          repaints.set(region, { region })
        }
      } else if (!repaints.has(region)) {
        repaints.set(`${region}#${said}`, { region, key: said })
      }
    }
  }
}

/**
 * What an item's key may be: letters, digits, hyphens and underscores, as an id is, for a selector to name it as it is.
 * Another, its region is painted again whole.
 */
export const ITEM_KEY = /^[\w-]{1,200}$/
