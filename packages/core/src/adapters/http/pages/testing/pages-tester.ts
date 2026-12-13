import type { HttpRouter }   from '../../../../application/http/router/http-router'
import type { AnyAction }    from '../action/action'
import type { InputOf }      from '../action/action'
import { post }              from '../action/action'
import { signalsNameOf }     from '../action/action'
import { inPage }            from '../page-scope/page-scope'
import type { PageProps }    from '../page/page'
import { LIVE }              from '../page/page'
import type { Region }       from '../region/region'
import { refresh }           from '../region/region'

/** One of Datastar's events, as an answer sends it: its name, and each of its lines of data by their first word. */
export type SentEvent = { event: string, data: Record<string, string> }

/** What an action answered, read: its status, the errors it painted by field, and the signals it set. */
export type ActionAnswer = {
  status: number
  /** Each field's error, as its alert says it: none for those it emptied. `_form` for those of the whole form. */
  errors: Record<string, string>
  /** The signals the page takes, all its patches in one. */
  signals: Record<string, unknown>
  events: SentEvent[]
}

/** A page open, with its live stream: what newt sends it as it changes. */
export type LivePage = {
  /** The names of the regions the next event has it paint again: it waits for it, a second at most. */
  /** What it was told to paint again, at once: a region whole by its name, an item of one as `contact-rows#<key>`. */
  repainted(timeoutMs?: number): Promise<string[]>
  /** Closes it, as a browser that leaves the page. */
  close(): void
}

export type PagesTesterOptions = {
  /** The headers of every request, as a browser's: who is signed in, say. */
  headers?: Record<string, string>
}

/** A test's pages: open one, paint a region, send an action, keep a page open. */
export type PagesTester = {
  /** A page's HTML, at its path under the pages' prefix: a status but 200 fails, saying it. */
  open(path: string): Promise<string>
  /** What a request answers, as it is: a status, a redirect. */
  answer(path: string, init?: RequestInit): Promise<Response>
  /** A region painted on its own with these signals, as Datastar asks for it: its element. Its path's params, in `params`. */
  region(region: Region<any>, signals?: Record<string, unknown>, options?: { params?: Record<string, string> }): Promise<string>
  /**
   * One item of a region painted alone, as an event that names its key has a page ask for it: whether the page has it
   * already, `present`. What it answers, read: its item, where it goes, or nothing.
   */
  item(region: Region<any>, key: string, signals?: Record<string, unknown>, options?: { present?: boolean, params?: Record<string, string> }): Promise<SentEvent[]>
  /**
   * An action sent as its form sends it, with its input as its form's signals; with `form: false`, as a button sends it,
   * its input in its post. What it answered, read.
   */
  action<A extends AnyAction>(action: A, input: Partial<InputOf<A>>, options?: { form?: boolean, done?: Record<string, unknown>, params?: Record<string, string> }): Promise<ActionAnswer>
  /** A page kept open, its live stream with it. */
  live(path: string): Promise<LivePage>
}

/** The events of an answer of Datastar's, read. */
export function eventsOf(text: string): SentEvent[] {
  return text.split('\n\n').filter(block => block.trim() !== '' && !block.startsWith(':')).map(block => {
    const lines = block.split('\n')
    const event = lines.find(line => line.startsWith('event: '))?.slice('event: '.length) ?? ''
    const data: Record<string, string> = {}
    for (const line of lines.filter(each => each.startsWith('data: '))) {
      const [key, ...rest] = line.slice('data: '.length).split(' ')
      data[key!] = data[key!] === undefined ? rest.join(' ') : `${data[key!]}\n${rest.join(' ')}`
    }
    return { event, data }
  })
}

/** The text of an element's HTML, its entities read: what a person sees. */
function textOf(html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&')
}

/** The path inside an expression of Datastar's: `@post('/a?b')`, or a refresh's `@get('/a?b' + …)`, is `/a?b`. */
function pathOf(expression: string): string {
  return /@(?:get|post)\('([^']+)'/.exec(expression)![1]!.replace(/\?$/, '')
}

/** What a test reads as a page painted with these params: where a region or an action is, its params filled. */
function asIn<T>(params: Record<string, string>, read: () => T): T {
  return inPage({ params } as PageProps, read)
}

/** What Datastar says with each request it sends: what has a guard's redirect load the page again. */
const FROM_DATASTAR = { 'datastar-request': 'true' }

/**
 * The pages of a router, as a test reads them: short, the same in every test. `pagesTester(await pagesAt(…))`.
 *
 * ```ts
 * const live = await pages.live('/contacts')
 * expect((await pages.action(createContact, { kind: 'person', name: ' ' })).errors.name).toBeDefined()
 * await pages.action(createContact, { kind: 'person', name: 'Ana' })
 * expect(await live.repainted()).toEqual(['contact-rows'])
 * ```
 */
export function pagesTester(router: HttpRouter, { headers = {} }: PagesTesterOptions = {}): PagesTester {
  const prefix = router.prefix.replace(/\/$/, '')
  const answer = async (path: string, init: RequestInit = {}) => {
    const request = new Request(`http://pages.test${path}`, { ...init, headers: { ...headers, ...init.headers as Record<string, string> } })
    const answered = await router.answer(request)
    if (answered === null) {
      throw new Error(`Nothing answers ${path}`)
    }
    return answered
  }
  return {
    answer: (path, init) => answer(`${prefix}${path}`, init),
    async open(path) {
      const page = await answer(`${prefix}${path}`)
      const html = await page.text()
      if (page.status !== 200) {
        throw new Error(`${path} answers ${page.status}: ${html.slice(0, 200)}`)
      }
      return html
    },
    async item(region, key, signals = {}, { present = false, params = {} } = {}) {
      const path = pathOf(asIn(params, () => refresh(region)))
      const query = `key=${encodeURIComponent(key)}${present ? '&present' : ''}&datastar=${encodeURIComponent(JSON.stringify(signals))}`
      return eventsOf(await (await answer(`${path}?${query}`, { headers: FROM_DATASTAR })).text())
    },
    async region(region, signals = {}, { params = {} } = {}) {
      const path = pathOf(asIn(params, () => refresh(region)))
      const events = eventsOf(await (await answer(`${path}?datastar=${encodeURIComponent(JSON.stringify(signals))}`, { headers: FROM_DATASTAR })).text())
      const painted = events.find(each => each.event === 'datastar-patch-elements')
      if (painted === undefined) {
        throw new Error(`The region at ${path} painted nothing: ${JSON.stringify(events)}`)
      }
      return painted.data['elements']!
    },
    async action(action, input, { form = true, done, params = {} } = {}) {
      const name = signalsNameOf(action)
      const path = pathOf(post(action, { params, form, ...form ? {} : { input }, ...done === undefined ? {} : { done } }))
      const answered = await answer(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...FROM_DATASTAR },
        body: JSON.stringify(form ? { [name]: input } : {}),
      })
      const events = answered.headers.get('content-type') === 'text/event-stream' ? eventsOf(await answered.text()) : []
      const errors: Record<string, string> = {}
      let signals: Record<string, unknown> = {}
      for (const { event, data } of events) {
        const field = /\[data-error-for="([^"]+)"\]$/.exec(data['selector'] ?? '')?.[1]
        if (event === 'datastar-patch-elements' && field !== undefined && textOf(data['elements'] ?? '') !== '') {
          errors[field] = textOf(data['elements']!)
        }
        if (event === 'datastar-patch-signals') {
          signals = { ...signals, ...JSON.parse(data['signals']!) as Record<string, unknown> }
        }
      }
      return { status: answered.status, errors, signals, events }
    },
    async live(path) {
      const closing = new AbortController()
      const stream = await answer(`${prefix}${path === '/' && prefix !== '' ? '' : path}?${LIVE}`, { signal: closing.signal, headers: FROM_DATASTAR })
      if (stream.headers.get('content-type') !== 'text/event-stream') {
        throw new Error(`${path} has no live stream: it answers ${stream.status}`)
      }
      const reader = stream.body!.getReader()
      // Its first word, that it is open.
      await reader.read()
      let pending: ReturnType<typeof reader.read> | null = null
      return {
        async repainted(timeoutMs = 1000) {
          const deadline = Date.now() + timeoutMs
          for (;;) {
            pending ??= reader.read()
            const left = deadline - Date.now()
            const read = await Promise.race([pending, Bun.sleep(Math.max(left, 0)).then(() => null)])
            if (read === null) {
              throw new Error(`${path} was told to paint nothing again in ${timeoutMs} ms`)
            }
            pending = null
            const text = new TextDecoder().decode(read.value)
            const told = /for \(const detail of (\[.*?\])\) window\.dispatchEvent\(new CustomEvent\('newt-repaint'/.exec(text)?.[1]
            if (told !== undefined) {
              return (JSON.parse(told) as { region: string, key?: string }[]).map(({ region, key }) => key === undefined ? region : `${region}#${key}`)
            }
          }
        },
        close: () => closing.abort(),
      }
    },
  }
}
