export function withHeadersSet(response: Response, headers: Record<string, string | null>): Response {
  const copy = new Response(response.body, response)
  for (const [name, value] of Object.entries(headers)) {
    if (value === null) {
      copy.headers.delete(name)
    } else {
      copy.headers.set(name, value)
    }
  }
  return copy
}

export function withHeaders(response: Response, headers: Record<string, string>): Response {
  const missing = Object.entries(headers).filter(([name]) => !response.headers.has(name))
  return missing.length === 0 ? response : withHeadersSet(response, Object.fromEntries(missing))
}
