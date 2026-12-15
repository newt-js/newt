import type { UiDrawerPlacement } from './drawer.variants'

/** Pointer speed (px/ms) past which a flick dismisses the drawer regardless of distance. */
export const DRAWER_VELOCITY_THRESHOLD = 0.4

/** Fraction of the panel that has to be dragged away before a slow drag dismisses it. */
export const DRAWER_CLOSE_THRESHOLD = 0.35

/** Exit/snap animation duration (ms). Mirrors the CSS transition on the panel. */
export const DRAWER_DURATION = 450

export type UiDrawerSnapPoint = number | string

export function isVerticalPlacement(placement: UiDrawerPlacement): boolean {
  return placement === 'top' || placement === 'bottom'
}

/** Sign of the drag that closes the drawer: +1 on Y for a bottom drawer, -1 on X for a left one. */
export function closingDirection(placement: UiDrawerPlacement): 1 | -1 {
  return placement === 'bottom' || placement === 'right' ? 1 : -1
}

/**
 * Pixels of the panel a snap point leaves visible. `0–1` is a fraction of the viewport, above that
 * pixels, and a string keeps its unit (`px`, `rem`, `em`, `%`, `vh`, `vw`).
 */
export function resolveSnapPoint(point: UiDrawerSnapPoint, viewportSize: number, rootFontSize = 16): number {
  if (typeof point === 'number') {
    return point <= 1 ? point * viewportSize : point
  }

  const value = Number.parseFloat(point)
  if (Number.isNaN(value)) {
    return 0
  }

  if (point.endsWith('rem') || point.endsWith('em')) {
    return value * rootFontSize
  }
  if (point.endsWith('%') || point.endsWith('vh') || point.endsWith('vw')) {
    return (value / 100) * viewportSize
  }

  return value
}

/** Keeps the given order, so an index maps back to the value of `[(snapPoint)]`. Expects ascending points. */
export function resolveSnapPoints(
  points: readonly UiDrawerSnapPoint[],
  viewportSize: number,
  rootFontSize = 16,
): number[] {
  return points.map(point => resolveSnapPoint(point, viewportSize, rootFontSize))
}

/** Index of the snap point closest to `size`. Returns -1 for an empty list. */
export function nearestSnapIndex(size: number, resolvedPoints: readonly number[]): number {
  if (!resolvedPoints.length) {
    return -1
  }

  let best = 0
  for (let i = 1; i < resolvedPoints.length; i++) {
    if (Math.abs(resolvedPoints[i] - size) < Math.abs(resolvedPoints[best] - size)) {
      best = i
    }
  }
  return best
}

/** Past the fully open position the panel moves with growing resistance, so it never leaves its edge. */
export function rubberband(distance: number, dimension: number): number {
  if (dimension <= 0) {
    return 0
  }
  return (1 - 1 / ((distance * 0.55) / dimension + 1)) * dimension
}

/** True when the gesture starts in something that can still scroll that way: the scroll takes it, not the drawer. */
export function isScrollableAway(
  target: EventTarget | null,
  panel: HTMLElement,
  placement: UiDrawerPlacement,
  delta: number,
): boolean {
  const vertical = isVerticalPlacement(placement)
  let node = target instanceof HTMLElement ? target : null

  while (node && node !== panel) {
    const style = getComputedStyle(node)
    const overflow = vertical ? style.overflowY : style.overflowX

    if (overflow === 'auto' || overflow === 'scroll') {
      const position = vertical ? node.scrollTop : node.scrollLeft
      const max = vertical ? node.scrollHeight - node.clientHeight : node.scrollWidth - node.clientWidth

      if (max > 0 && ((delta > 0 && position > 0) || (delta < 0 && position < max))) {
        return true
      }
    }

    node = node.parentElement
  }

  return false
}

/**
 * Controls that own the pointer, so dragging one does not swipe the drawer. Buttons are not among
 * them: a press on one may start a swipe, and a tap under the threshold still clicks.
 */
export function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false
  }

  return !!target.closest(
    'input, textarea, select, a[href], [role="slider"], [contenteditable=""], [contenteditable="true"], [data-no-drag]',
  )
}
