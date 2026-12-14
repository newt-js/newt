export type StoredFile = { size: number, contentType: string | null }

export type OpenFile = StoredFile & { stream: ReadableStream<Uint8Array> }

export type PutOptions = { contentType: string }

export type UploadAddressOptions = {
  expiresIn: number
  contentType: string
  size: number
}

export type UploadAddress = {
  url: string
  headers: Record<string, string>
}

export type DownloadUrlOptions = {
  expiresIn: number
  contentType: string
  filename?: string
  disposition?: 'attachment' | 'inline'
}

export interface StorageAdapter {
  put(key: string, body: Blob | Uint8Array<ArrayBuffer> | string, options: PutOptions): Promise<StoredFile>
  open(key: string): Promise<OpenFile | null>
  head(key: string, bytes: number): Promise<Uint8Array | null>
  stat(key: string): Promise<StoredFile | null>
  delete(key: string): Promise<void>
  uploadUrl(key: string, options: UploadAddressOptions): Promise<UploadAddress>
  signedUrl(key: string, options: DownloadUrlOptions): Promise<string>
}

export interface PublicStorageAdapter extends StorageAdapter {
  url(key: string): string
}

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/

export function assertStorageKey(key: string): void {
  if (key.length > 900 || !key.split('/').every(segment => SEGMENT.test(segment))) {
    throw new Error(`'${key}' is no storage key: names of letters, digits, '.', '_' and '-', joined by '/'`)
  }
}
