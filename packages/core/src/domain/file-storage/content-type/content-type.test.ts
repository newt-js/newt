import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
// --------------------------------------------------------
import { contentDisposition } from './content-type'
import { matchesType }        from './content-type'
import { mayShowInline }      from './content-type'
import { mediaType }          from './content-type'

describe('mediaType', () => {
  test('is the type without its parameters, in lower case', () => {
    expect(mediaType('text/csv; charset=utf-8')).toBe('text/csv')
    expect(mediaType(' Text/CSV ')).toBe('text/csv')
    expect(mediaType('image/png')).toBe('image/png')
  })

  test('of nothing said is nothing', () => {
    expect(mediaType('')).toBe('')
  })
})

const PNG = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
const ftyp = (brand: string) => new Uint8Array([0, 0, 0, 0x18, ...new TextEncoder().encode(`ftyp${brand}`), 0, 0, 0, 0])
const EXE = new Uint8Array([0x4D, 0x5A, 0x90, 0])

describe('matchesType', () => {
  test('a file is the type its first bytes say', () => {
    expect(matchesType(PNG, 'image/png')).toBe(true)
    expect(matchesType(PNG, 'image/jpeg')).toBe(false)
  })

  test('a program is refused under any type a module would take', () => {
    expect(matchesType(EXE, 'image/png')).toBe(false)
    expect(matchesType(EXE, 'text/plain')).toBe(false)
  })

  test('bytes of no known kind fit any type that has no signature, as text', () => {
    expect(matchesType(new TextEncoder().encode('hello'), 'text/plain; charset=utf-8')).toBe(true)
    expect(matchesType(new TextEncoder().encode('hello'), 'image/png')).toBe(false)
  })

  test('skips the bytes a signature leaves open, and a head too short fits none', () => {
    expect(matchesType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]), 'image/webp')).toBe(true)
    expect(matchesType(PNG.slice(0, 4), 'image/png')).toBe(false)
  })

  test('a file of the mp4 family is the type its brand says', () => {
    expect(matchesType(ftyp('heic'), 'image/heic')).toBe(true)
    expect(matchesType(ftyp('heic'), 'image/png')).toBe(false)
    expect(matchesType(ftyp('heic'), 'video/mp4')).toBe(false)
    expect(matchesType(ftyp('mif1'), 'image/heif')).toBe(true)
    expect(matchesType(ftyp('qt  '), 'video/quicktime')).toBe(true)
    expect(matchesType(ftyp('M4A '), 'audio/x-m4a')).toBe(true)
    expect(matchesType(ftyp('avif'), 'image/avif')).toBe(true)
    expect(matchesType(ftyp('isom'), 'video/mp4')).toBe(true)
  })
})

describe('contentDisposition', () => {
  test('is an attachment unless told inline, and only types a browser shows safely may be', () => {
    expect(contentDisposition('image/png')).toBe('attachment')
    expect(contentDisposition('image/png', 'inline')).toBe('inline')
    expect(contentDisposition('text/html', 'inline')).toBe('attachment')
  })

  test('names the file in plain ASCII and in UTF-8', () => {
    expect(contentDisposition('application/pdf', 'attachment', 'año "1".pdf')).toBe(`attachment; filename="a_o _1_.pdf"; filename*=UTF-8''a%C3%B1o%20%221%22.pdf`)
    expect(contentDisposition('application/pdf', 'attachment', "it's (1)*.pdf")).toBe(`attachment; filename="it's (1)*.pdf"; filename*=UTF-8''it%27s%20%281%29%2A.pdf`)
  })
})

describe('mayShowInline', () => {
  test('is an image or a PDF, whatever the parameters', () => {
    expect(mayShowInline('image/jpeg; charset=binary')).toBe(true)
    expect(mayShowInline('image/svg+xml')).toBe(false)
  })
})
