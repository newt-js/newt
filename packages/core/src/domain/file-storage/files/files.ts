import { KnownError }                from '../../errors/errors'
import { SNIFF_BYTES }               from '../content-type/content-type'
import { matchesType }               from '../content-type/content-type'
import { mediaType }                 from '../content-type/content-type'
import type { DownloadUrlOptions }   from '../storage-adapter'
import type { OpenFile }             from '../storage-adapter'
import type { PublicStorageAdapter } from '../storage-adapter'
import type { PutOptions }           from '../storage-adapter'
import type { StorageAdapter }       from '../storage-adapter'
import type { StoredFile }           from '../storage-adapter'
import type { UploadAddress }        from '../storage-adapter'
import type { UploadAddressOptions } from '../storage-adapter'
import { assertStorageKey }          from '../storage-adapter'

export const DEFAULT_MAX_UPLOAD_BYTES = 1024 * 1024

export type UploadUrlOptions = UploadAddressOptions & {
  maxBytes?: number | undefined
}

/** What an upload must be: its type, and at most how long. */
export type UploadRule = {
  contentType: string
  maxBytes?: number
}

/** Why an upload is refused once it is there. */
export type UploadRefusal = 'missing' | 'too_large' | 'wrong_type'

export class UploadTooLarge extends KnownError<{ maxBytes: number }> {
  readonly kind = 'too_large'
  readonly code = 'upload_too_large'
  constructor(maxBytes: number) {
    super(`The file is longer than the ${maxBytes} bytes it may be`, { maxBytes })
  }
}

export abstract class Files<A extends StorageAdapter = StorageAdapter> {
  constructor(protected readonly adapter: A, protected readonly prefix: string) {
    assertStorageKey(prefix)
  }

  abstract in(prefix: string): Files<A>

  put(key: string, body: Blob | Uint8Array<ArrayBuffer> | string, options: PutOptions): Promise<StoredFile> {
    return this.adapter.put(this.full(key), body, options)
  }

  open(key: string): Promise<OpenFile | null> {
    return this.adapter.open(this.full(key))
  }

  stat(key: string): Promise<StoredFile | null> {
    return this.adapter.stat(this.full(key))
  }

  delete(key: string): Promise<void> {
    return this.adapter.delete(this.full(key))
  }

  async uploadUrl(key: string, { maxBytes = DEFAULT_MAX_UPLOAD_BYTES, ...address }: UploadUrlOptions): Promise<UploadAddress> {
    if (!Number.isSafeInteger(address.size) || address.size < 0) {
      throw new Error(`${address.size} is no length of a file`)
    }
    if (address.size > maxBytes) {
      throw new UploadTooLarge(maxBytes)
    }
    return this.adapter.uploadUrl(this.full(key), address)
  }

  async verifyUpload(key: string, { contentType, maxBytes = DEFAULT_MAX_UPLOAD_BYTES }: UploadRule): Promise<UploadRefusal | null> {
    const full = this.full(key)
    const stored = await this.adapter.stat(full)
    if (!stored) {
      return 'missing'
    }
    if (stored.size > maxBytes) {
      return 'too_large'
    }
    if (mediaType(stored.contentType ?? '') !== mediaType(contentType)) {
      return 'wrong_type'
    }
    const head = await this.adapter.head(full, SNIFF_BYTES)
    return head && matchesType(head, contentType) ? null : 'wrong_type'
  }

  protected full(key: string): string {
    const full = `${this.prefix}/${key}`
    assertStorageKey(full)
    return full
  }
}

export class PrivateFiles extends Files {
  in(prefix: string): PrivateFiles {
    return new PrivateFiles(this.adapter, this.full(prefix))
  }

  signedUrl(key: string, options: DownloadUrlOptions): Promise<string> {
    return this.adapter.signedUrl(this.full(key), options)
  }
}

export class PublicFiles extends Files<PublicStorageAdapter> {
  in(prefix: string): PublicFiles {
    return new PublicFiles(this.adapter, this.full(prefix))
  }

  url(key: string): string {
    return this.adapter.url(this.full(key))
  }
}

export type StorageOptions = {
  private?: StorageAdapter
  public?: PublicStorageAdapter
}

export type ContextStorage = {
  readonly private: PrivateFiles
  readonly public: PublicFiles
}
