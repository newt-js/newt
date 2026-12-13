import { S3Client }                from 'bun'
import { afterAll }                from 'bun:test'
import { describe }                from 'bun:test'
import { expect }                  from 'bun:test'
import { test }                    from 'bun:test'
// --------------------------------------------------------
import { describeStorageContract } from '../../../../domain/file-storage/contract/describe-storage-contract/describe-storage-contract'
import { PublicFiles }             from '../../../../domain/file-storage/files/files'
import { S3PublicStorage }         from './s3-storage'
import { S3Storage }               from './s3-storage'

const url = process.env.S3_TEST_URL ? new URL(process.env.S3_TEST_URL) : null
const options = url && {
  accessKeyId: decodeURIComponent(url.username),
  secretAccessKey: decodeURIComponent(url.password),
  endpoint: url.origin,
  bucket: url.pathname.slice(1),
}

if (!options) {
  test.skip('S3Storage runs against a bucket: set S3_TEST_URL=http://key:secret@host:port/bucket', () => {})
} else {
  describeStorageContract('S3Storage', { open: () => S3Storage.open(options) })

  describe('S3Storage', () => {
    test('a bucket that is not there is said when it opens, not at the first file', async () => {
      await expect(S3Storage.open({ ...options, bucket: `none-${crypto.randomUUID()}` })).rejects.toThrow('cannot be reached')
    })

    test('credentials it refuses are said when it opens too', async () => {
      await expect(S3Storage.open({ ...options, secretAccessKey: 'not-the-secret' })).rejects.toThrow('cannot be reached')
    })

    test('an upload address that expired is refused', async () => {
      const storage = await S3Storage.open(options)
      const key = `expired-${crypto.randomUUID()}`
      const address = await storage.uploadUrl(key, { expiresIn: 1, contentType: 'text/plain', size: 4 })

      await Bun.sleep(2100)

      expect((await fetch(address.url, { method: 'PUT', body: 'late', headers: address.headers })).status).toBe(403)
      expect(await storage.stat(key)).toBeNull()
    })

    test('a stream of no length said is refused, as its length cannot be held to', async () => {
      const storage = await S3Storage.open(options)
      const key = `stream-${crypto.randomUUID()}`
      const address = await storage.uploadUrl(key, { expiresIn: 60, contentType: 'text/plain', size: 4 })

      expect((await fetch(address.url, { method: 'PUT', body: new Blob(['long enough']).stream(), headers: address.headers })).ok).toBe(false)
      expect(await storage.stat(key)).toBeNull()
    })

    test('an upload address asks for the disposition what it keeps is served with, a page only ever downloaded', async () => {
      const storage = await S3Storage.open(options)

      expect((await storage.uploadUrl('a', { expiresIn: 60, contentType: 'text/html', size: 1 })).headers).toEqual({ 'content-type': 'text/html', 'content-disposition': 'attachment' })
      expect((await storage.uploadUrl('a', { expiresIn: 60, contentType: 'image/png', size: 1 })).headers).toEqual({ 'content-type': 'image/png', 'content-disposition': 'inline' })
    })
  })
  describe('S3PublicStorage', () => {
    const prefix = `public-${crypto.randomUUID()}`
    const written: string[] = []
    afterAll(() => Promise.all(written.map(key => new S3Client(options).delete(key))))

    test('a public file has one address, under where it is read from', async () => {
      const storage = await S3PublicStorage.open({ ...options, publicUrl: 'https://cdn.example.com/' })

      expect(storage.url('boards/avatar/a')).toBe('https://cdn.example.com/boards/avatar/a')
    })

    test('a page or an SVG kept is only ever downloaded from the bucket, an image shown', async () => {
      const files = new PublicFiles(await S3PublicStorage.open({ ...options, publicUrl: 'https://cdn.example.com/' }), prefix)
      const bucket = new S3Client(options)
      written.push(`${prefix}/svg`, `${prefix}/png`)
      await files.put('svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', { contentType: 'image/svg+xml' })
      await files.put('png', new Uint8Array([0x89, 0x50, 0x4E, 0x47]), { contentType: 'image/png' })

      const served = (key: string) => fetch(bucket.presign(`${prefix}/${key}`, { method: 'GET', expiresIn: 60 }))

      expect((await served('svg')).headers.get('content-disposition')).toBe('attachment')
      expect((await served('png')).headers.get('content-disposition')).toBe('inline')
    })

    test('a page or an SVG a client uploaded is only ever downloaded from the bucket too', async () => {
      const files = new PublicFiles(await S3PublicStorage.open({ ...options, publicUrl: 'https://cdn.example.com/' }), prefix)
      const bucket = new S3Client(options)
      const page = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
      written.push(`${prefix}/uploaded`)

      const address = await files.uploadUrl('uploaded', { expiresIn: 60, contentType: 'image/svg+xml', size: page.byteLength })
      const sent = await fetch(address.url, { method: 'PUT', body: page, headers: address.headers })
      const served = await fetch(bucket.presign(`${prefix}/uploaded`, { method: 'GET', expiresIn: 60 }))

      expect(sent.ok).toBe(true)
      expect(served.headers.get('content-disposition')).toBe('attachment')
    })
  })
}
