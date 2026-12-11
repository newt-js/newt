/** A page's answer: a Response as it is; anything else, HTML painted on the server, as its text. */
export async function htmlAnswer(painted: unknown): Promise<Response> {
  const html = await painted
  if (html instanceof Response) {
    return html
  }
  return new Response(String(html), { headers: { 'content-type': 'text/html; charset=utf-8' } })
}
