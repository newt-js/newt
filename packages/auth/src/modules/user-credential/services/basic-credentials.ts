/** A client's id and secret in a Basic header, each half form-urlencoded first (RFC 6749 §2.3.1); empty when there are none. */
export function basicCredentials(request: Request): { clientId: string, clientSecret: string } {
  const [scheme, encoded = ''] = (request.headers.get('authorization') ?? '').split(' ')
  const decoded = scheme?.toLowerCase() === 'basic' ? Buffer.from(encoded, 'base64').toString() : ''
  const colon = decoded.indexOf(':')
  const unescape = (text: string) => decodeURIComponent(text.replaceAll('+', ' '))
  try {
    return { clientId: unescape(decoded.slice(0, Math.max(colon, 0))), clientSecret: unescape(decoded.slice(colon + 1)) }
  } catch {
    return { clientId: '', clientSecret: '' }
  }
}
