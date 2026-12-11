import type { Html } from '@newt-js/html'

/** HTML painted on the server, as an answer. */
export function htmlAnswer(html: Html): Response {
  return new Response(html.toString(), { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
