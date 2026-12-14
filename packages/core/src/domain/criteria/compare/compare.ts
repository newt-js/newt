/** Orders two values as SQL does: null first, numbers and booleans as such, anything else as text by code point. */
export function compare(a: unknown, b: unknown): number {
  if (a === b) {
    return 0
  }
  if (a === null || a === undefined) {
    return -1
  }
  if (b === null || b === undefined) {
    return 1
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(a) - Number(b)
  }
  const x = String(a)
  const y = String(b)
  const length = Math.min(x.length, y.length)
  for (let i = 0; i < length; i++) {
    const unitOfX = x.charCodeAt(i)
    const unitOfY = y.charCodeAt(i)
    if (unitOfX !== unitOfY) {
      return codePointRank(unitOfX) - codePointRank(unitOfY)
    }
  }
  return x.length - y.length
}

// Surrogates rank after U+FFFF, so UTF-16 units sort as code points, and as UTF-8 bytes do.
function codePointRank(unit: number): number {
  if (unit < 0xd800) {
    return unit
  }
  return unit >= 0xe000 ? unit - 0x800 : unit + 0x2000
}
