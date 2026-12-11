/** How Datastar puts patched elements in the page: `outer`, its default, morphs the element with the same id. */
export type PatchMode = 'outer' | 'inner' | 'replace' | 'prepend' | 'append' | 'before' | 'after' | 'remove'

export type PatchElementsOptions = {
  /** Where they go: a CSS selector. Without it, each goes where the element with its id is. */
  selector?: string
  /** How they go there: `outer` without it. */
  mode?: PatchMode
}

/** One server-sent event: its name, and each of its lines of data. */
function event(name: string, lines: string[]): string {
  return `event: ${name}\n${lines.map(line => `data: ${line}\n`).join('')}\n`
}

/**
 * `datastar-patch-elements`: HTML for Datastar to put in the page. Each line of it is a line of data, as the protocol
 * wants: an event's data never holds a line break of its own.
 */
export function patchElements(html: string, { selector, mode }: PatchElementsOptions = {}): string {
  return event('datastar-patch-elements', [
    ...selector === undefined ? [] : [`selector ${selector}`],
    ...mode === undefined || mode === 'outer' ? [] : [`mode ${mode}`],
    ...html.split(/\r?\n/).map(line => `elements ${line}`),
  ])
}

/** `datastar-patch-signals`: values for Datastar to merge into the page's signals; null removes one. */
export function patchSignals(signals: Record<string, unknown>): string {
  return event('datastar-patch-signals', [`signals ${JSON.stringify(signals)}`])
}

/** These events, as an answer: a stream Datastar reads, never kept by a cache. */
export function eventStream(...events: string[]): Response {
  return new Response(events.join(''), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' } })
}

/** An event that has the browser load its page again: what a region answers when its guards stop it. */
export function reloadPage(): string {
  return patchElements('<script data-effect="el.remove()">window.location.reload()</script>', { selector: 'body', mode: 'append' })
}
