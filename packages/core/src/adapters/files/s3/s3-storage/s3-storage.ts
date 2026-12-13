import { S3Client }                  from 'bun'
// --------------------------------------------------------
import type { FilesAdapter }         from '../../../../application/data/data'
import { envNameOf }                 from '../../../../application/data/data'
import { requiredEnv }               from '../../../../application/data/data'
import { contentDisposition }        from '../../../../domain/file-storage/content-type/content-type'
import type { DownloadUrlOptions }   from '../../../../domain/file-storage/storage-adapter'
import type { OpenFile }             from '../../../../domain/file-storage/storage-adapter'
import type { PublicStorageAdapter } from '../../../../domain/file-storage/storage-adapter'
import type { PutOptions }           from '../../../../domain/file-storage/storage-adapter'
import type { StorageAdapter }       from '../../../../domain/file-storage/storage-adapter'
import type { StoredFile }           from '../../../../domain/file-storage/storage-adapter'
import type { UploadAddress }        from '../../../../domain/file-storage/storage-adapter'
import type { UploadAddressOptions } from '../../../../domain/file-storage/storage-adapter'
import { MemoryStorage }             from '../../memory/memory-storage/memory-storage'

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

export type S3StorageOptions = {
  bucket: string
  accessKeyId: string
  secretAccessKey: string
  sessionToken?: string
  region?: string
  endpoint?: string
  virtualHostedStyle?: boolean
}

const isMissing = (error: unknown) => (error as { code?: string }).code === 'NoSuchKey'

/** What was read, or null for a file that is not there. */
const orNull = <T>(read: Promise<T>): Promise<T | null> => read.catch((error: unknown) => {
  if (isMissing(error)) {
    return null
  }
  throw error
})

/** Files in an S3 bucket, with Bun's client: addresses to upload and download them are presigned. */
export class S3Storage implements StorageAdapter {

  protected readonly client: S3Client
  private readonly secretAccessKey: string

  protected constructor(options: S3StorageOptions) {
    this.client = new S3Client(options)
    this.secretAccessKey = options.secretAccessKey
  }

  static async open(options: S3StorageOptions): Promise<S3Storage> {
    return new S3Storage(options).reached(options.bucket)
  }

  async put(key: string, body: Blob | Uint8Array<ArrayBuffer> | string, { contentType }: PutOptions): Promise<StoredFile> {
    const size = await this.client.write(key, body, { type: contentType, contentDisposition: contentDisposition(contentType, 'inline') })
    return { size, contentType }
  }

  async open(key: string): Promise<OpenFile | null> {
    const stored = await this.stat(key)
    return stored && { ...stored, stream: this.client.file(key).stream() }
  }

  async head(key: string, bytes: number): Promise<Uint8Array | null> {
    return orNull(this.client.file(key).slice(0, bytes).bytes().catch((error: unknown) => {
      if ((error as { code?: string }).code === 'InvalidRange') {
        return new Uint8Array()
      }
      throw error
    }))
  }

  async stat(key: string): Promise<StoredFile | null> {
    const stats = await orNull(this.client.stat(key))
    return stats && { size: stats.size, contentType: stats.type || null }
  }

  async delete(key: string): Promise<void> {
    await this.client.delete(key)
  }

  async uploadUrl(key: string, { expiresIn, contentType, size }: UploadAddressOptions): Promise<UploadAddress> {
    const headers = { 'content-type': contentType, 'content-disposition': contentDisposition(contentType, 'inline') }
    return { url: withSignedLength(this.client.presign(key, { method: 'PUT', expiresIn }), size, headers, this.secretAccessKey), headers }
  }

  async signedUrl(key: string, { expiresIn, contentType, disposition, filename }: DownloadUrlOptions): Promise<string> {
    return this.client.presign(key, {
      method: 'GET',
      expiresIn,
      type: contentType,
      contentDisposition: contentDisposition(contentType, disposition, filename),
    })
  }

  protected async reached(bucket: string): Promise<this> {
    try {
      await this.client.file('newt-storage-check').slice(0, 1).bytes()
      return this
    } catch (error) {
      if (isMissing(error)) {
        return this
      }
      throw new Error(`The bucket '${bucket}' cannot be reached: ${(error as Error).message}`, { cause: error })
    }
  }
}

/** A context's files in the S3 bucket <CONTEXT>_S3_BUCKET names, reached with the S3_* variables; in memory for its tests. */
export function s3Files(): FilesAdapter {
  return {
    open: async (context, { place }) => {
      if (place === 'memory') return { private: new MemoryStorage() }
      return {
        private: await S3Storage.open({
          bucket: requiredEnv(`${envNameOf(context)}_S3_BUCKET`),
          accessKeyId: requiredEnv('S3_ACCESS_KEY_ID'),
          secretAccessKey: requiredEnv('S3_SECRET_ACCESS_KEY'),
          region: Bun.env.S3_REGION ?? 'us-east-1',
          ...Bun.env.S3_ENDPOINT ? { endpoint: Bun.env.S3_ENDPOINT } : {},
        }),
      }
    },
  }
}

export type S3PublicStorageOptions = S3StorageOptions & {
  publicUrl: string
}

/** Files in an S3 bucket anyone may read, at its public address. */
export class S3PublicStorage extends S3Storage implements PublicStorageAdapter {

  private readonly publicUrl: string

  private constructor(options: S3PublicStorageOptions) {
    super(options)
    this.publicUrl = options.publicUrl.replace(/\/+$/, '')
  }

  static override async open(options: S3PublicStorageOptions): Promise<S3PublicStorage> {
    return new S3PublicStorage(options).reached(options.bucket)
  }

  url(key: string): string {
    return `${this.publicUrl}/${key}`
  }
}
