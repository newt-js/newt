/** What `encodeURIComponent` keeps as it is, and a string of an expression would end at, or what follows it run. */
const KEPT = /['()!*~]/g

const percent = (char: string) => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`

/**
 * A value as one part of a URL, a path's segment or a query's value: escaped as `encodeURIComponent` does, and its
 * `'`, `(`, `)`, `!`, `*` and `~` too, which it keeps.
 */
export function urlComponent(value: string): string {
  return encodeURIComponent(value).replace(KEPT, percent)
}

/** The characters of a URL a Datastar expression's string holds as they are: none of them ends it, nor its attribute. */
const PLAIN = /[^A-Za-z0-9\-._/?=&%:,;@+]/gu

/**
 * A URL as the string of a Datastar expression, its quotes too: `@get(${urlLiteral(path)})`. Every character but the
 * plain ones of a URL is percent-encoded, as UTF-8, a lone surrogate as U+FFFD: a `'`, a `"`, a `\`, a `<`, a line break, whatever a path, a param
 * or a query holds, never ends the string, the expression or the attribute it is in. A URL already escaped stays as it
 * is: its `%` is kept.
 */
export function urlLiteral(url: string): string {
  return `'${url.replace(PLAIN, char => (char.length === 1 && /[\uD800-\uDFFF]/.test(char) ? '%EF%BF%BD' : encodeURIComponent(char).replace(KEPT, percent)))}'`
}
