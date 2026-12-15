// One stack for every kind of overlay Escape can dismiss, so one Escape closes only the topmost, whatever its kind.
// Refs are compared by identity.
const stack: object[] = []

export function pushOverlay(ref: object): void {
  if (!stack.includes(ref)) {
    stack.push(ref)
  }
}

/** Safe to call more than once. */
export function popOverlay(ref: object): void {
  const index = stack.indexOf(ref)
  if (index >= 0) {
    stack.splice(index, 1)
  }
}

/** Whether `ref` is the overlay Escape should act on. */
export function isTopmostOverlay(ref: object): boolean {
  return stack.length > 0 && stack[stack.length - 1] === ref
}

/** For tests. */
export function openOverlayCount(): number {
  return stack.length
}
