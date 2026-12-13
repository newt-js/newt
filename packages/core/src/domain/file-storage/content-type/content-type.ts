export function mediaType(contentType: string): string {
  return contentType.split(';')[0]!.trim().toLowerCase()
}

/** The bytes a type of file starts with, from byte `at`: a null byte is any. */
type Signature = { bytes: (number | null)[], at?: number, types: string[] }

const ZIP_BASED = ['application/zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']

const SIGNATURES: Signature[] = [
  { bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], types: ['image/png'] },
  { bytes: [0xFF, 0xD8, 0xFF], types: ['image/jpeg'] },
  { bytes: [0x47, 0x49, 0x46, 0x38], types: ['image/gif'] },
  { bytes: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50], types: ['image/webp'] },
  ftypSignature('avif', ['image/avif']),
  ...['heic', 'heix', 'heim', 'heis'].map(brand => ftypSignature(brand, ['image/heic'])),
  ...['mif1', 'msf1'].map(brand => ftypSignature(brand, ['image/heif', 'image/heic'])),
  ftypSignature('qt  ', ['video/quicktime']),
  ftypSignature('M4A ', ['audio/mp4', 'audio/x-m4a']),
  { bytes: [0x25, 0x50, 0x44, 0x46, 0x2D], types: ['application/pdf'] },
  { bytes: [0x50, 0x4B, 0x03, 0x04], types: ZIP_BASED },
  { bytes: [0x1F, 0x8B], types: ['application/gzip'] },
  ftypSignature('', ['video/mp4', 'audio/mp4']),
  { bytes: [0x1A, 0x45, 0xDF, 0xA3], types: ['video/webm', 'audio/webm'] },
  { bytes: [0x4D, 0x5A], types: ['application/vnd.microsoft.portable-executable'] },
  { bytes: [0x7F, 0x45, 0x4C, 0x46], types: ['application/x-elf'] },
]

const KNOWN = new Set(SIGNATURES.flatMap(signature => signature.types))

export const SNIFF_BYTES = 16

/** Whether a file whose first bytes are `head` is of the type: one of no known kind fits any type that has no signature, as text. */
export function matchesType(head: Uint8Array, contentType: string): boolean {
  const type = mediaType(contentType)
  const found = SIGNATURES.find(({ bytes, at = 0 }) => bytes.every((byte, index) => byte === null || head[at + index] === byte))
  return found ? found.types.includes(type) : !KNOWN.has(type)
}

/** The signature of a file of the mp4 family: `ftyp` and its brand, from byte 4. */
function ftypSignature(brand: string, types: string[]): Signature {
  return { bytes: [...`ftyp${brand}`].map(char => char.charCodeAt(0)), at: 4, types }
}

const SHOWN_AS_THEY_ARE = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'application/pdf'])

export function mayShowInline(contentType: string): boolean {
  return SHOWN_AS_THEY_ARE.has(mediaType(contentType))
}

export function contentDisposition(contentType: string, disposition: 'attachment' | 'inline' = 'attachment', filename?: string): string {
  const shown = disposition === 'inline' && mayShowInline(contentType) ? 'inline' : 'attachment'
  if (filename === undefined) {
    return shown
  }
  const plain = filename.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_')
  return `${shown}; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(filename).replace(/['()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)}`
}
