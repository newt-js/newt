/** As encodeURIComponent, and the signs it leaves too, as S3 signs them. */
const encoded = (text: string) => encodeURIComponent(text).replace(/[!'()*]/g, sign => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`)

const hmac = (key: string | Uint8Array, text: string) => new Bun.CryptoHasher('sha256', key).update(text).digest()

const sha256 = (text: string) => new Bun.CryptoHasher('sha256').update(text).digest('hex')

/** A presigned PUT signed again with its content-length among its headers, so S3 takes no other size. */
export function withSignedLength(address: string, length: number, headers: Record<string, string>, secretAccessKey: string): string {
  const url = new URL(address)
  const signed = Object.entries({ ...headers, 'content-length': String(length), host: url.host })
    .map(([name, value]) => [name.toLowerCase(), value.trim().replace(/\s+/g, ' ')] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  const names = signed.map(([name]) => name).join(';')
  url.searchParams.delete('X-Amz-Signature')
  url.searchParams.set('X-Amz-SignedHeaders', names)

  const query = [...url.searchParams]
    .map(([name, value]) => `${encoded(name)}=${encoded(value)}`)
    .sort()
    .join('&')
  const request = ['PUT', url.pathname, query, ...signed.map(([name, value]) => `${name}:${value}`), '', names, 'UNSIGNED-PAYLOAD'].join('\n')

  const date = url.searchParams.get('X-Amz-Date')!
  const scope = url.searchParams.get('X-Amz-Credential')!.split('/').slice(1)
  const key = scope.reduce<string | Uint8Array>((signed, part) => hmac(signed, part), `AWS4${secretAccessKey}`)
  const signature = new Bun.CryptoHasher('sha256', key)
    .update(['AWS4-HMAC-SHA256', date, scope.join('/'), sha256(request)].join('\n'))
    .digest('hex')

  return `${url.origin}${url.pathname}?${query}&X-Amz-Signature=${signature}`
}
