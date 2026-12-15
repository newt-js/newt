import type { ConnectedPosition } from '@angular/cdk/overlay'

/**
 * The trigger's edge the menu opens from. `left`/`right` are physical; `inline-start`/`inline-end` follow the
 * trigger's direction (a submenu opens on `inline-end`).
 */
export type UiDropdownSide = 'top' | 'right' | 'bottom' | 'left' | 'inline-start' | 'inline-end'

/** Alignment along that edge; `start`/`end` follow the direction. */
export type UiDropdownAlign = 'start' | 'center' | 'end'

const OPPOSITE_SIDE: Record<UiDropdownSide, UiDropdownSide> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
  'inline-start': 'inline-end',
  'inline-end': 'inline-start',
}

const isVertical = (side: UiDropdownSide) => side === 'top' || side === 'bottom'

export function isDropdownSideLeft(side: UiDropdownSide, rtl: boolean): boolean {
  if (side === 'left') return true
  if (side === 'right') return false
  return (side === 'inline-start') !== rtl
}

// CDK `start`/`end` follow the overlay direction while `offsetX` is always physical: in RTL the sides swap and the
// offset is mirrored, so the menu stays on the requested side with the gap pointing away.
function toConnectedPosition(
  side: UiDropdownSide,
  align: UiDropdownAlign,
  offset: number,
  rtl: boolean,
  alignOffset: number,
): ConnectedPosition {
  if (isVertical(side)) {
    // Mirrored in RTL, and measured from the aligned edge, so it flips for `end`.
    const logicalShift = align === 'end' ? -alignOffset : alignOffset
    const position: ConnectedPosition = {
      originX: align,
      originY: side === 'bottom' ? 'bottom' : 'top',
      overlayX: align,
      overlayY: side === 'bottom' ? 'top' : 'bottom',
      offsetY: side === 'bottom' ? offset : -offset,
    }
    if (alignOffset !== 0) {
      position.offsetX = rtl ? -logicalShift : logicalShift
    }
    return position
  }

  const verticalAlign = { start: 'top', center: 'center', end: 'bottom' } as const
  const onLeft = isDropdownSideLeft(side, rtl)
  // CDK `start` is the physical left in LTR and the physical right in RTL.
  const cdkStart = onLeft !== rtl

  return {
    originX: cdkStart ? 'start' : 'end',
    originY: verticalAlign[align],
    overlayX: cdkStart ? 'end' : 'start',
    overlayY: verticalAlign[align],
    offsetX: onLeft ? -offset : offset,
    ...(alignOffset !== 0 ? { offsetY: align === 'end' ? -alignOffset : alignOffset } : {}),
  }
}

// After the preferred position, the opposite side first (a flip keeps the menu against the trigger), then the other
// alignments.
export function buildDropdownPositions(
  side: UiDropdownSide,
  align: UiDropdownAlign,
  offset: number,
  rtl = false,
  alignOffset = 0,
): ConnectedPosition[] {
  const fallbackAligns: UiDropdownAlign[] = (['start', 'center', 'end'] as const).filter(value => value !== align)

  return [
    toConnectedPosition(side, align, offset, rtl, alignOffset),
    toConnectedPosition(OPPOSITE_SIDE[side], align, offset, rtl, alignOffset),
    ...fallbackAligns.map(fallbackAlign => toConnectedPosition(side, fallbackAlign, offset, rtl, alignOffset)),
    ...fallbackAligns.map(fallbackAlign =>
      toConnectedPosition(OPPOSITE_SIDE[side], fallbackAlign, offset, rtl, alignOffset),
    ),
  ]
}
