/** Whether a value holds, in a text or a key however deep, the NUL character or a lone surrogate: no database keeps them as given. */
export function holdsNul(value: unknown): boolean {
  if (typeof value === 'string') {
    return unstorable(value)
  }
  if (Array.isArray(value)) {
    return value.some(holdsNul)
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Uint8Array)) {
    return Object.entries(value).some(([key, each]) => unstorable(key) || holdsNul(each))
  }
  return false
}

function unstorable(text: string): boolean {
  return text.includes('\u0000') || !text.isWellFormed()
}
