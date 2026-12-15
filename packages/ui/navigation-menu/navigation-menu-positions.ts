import type { ConnectedPosition }     from '@angular/cdk/overlay'
// --------------------------------------------------------
import type { UiNavigationMenuAlign } from './navigation-menu.variants'

export type UiNavigationMenuSide = 'top' | 'right' | 'bottom' | 'left'

export const NAVIGATION_MENU_POSITIONS_MAP: Record<UiNavigationMenuSide, Record<UiNavigationMenuAlign, ConnectedPosition[]>> = {
  bottom: {
    start: [
      {
        originX: 'start',
        originY: 'bottom',
        overlayX: 'start',
        overlayY: 'top',
        offsetY: 8,
      },
      {
        originX: 'start',
        originY: 'top',
        overlayX: 'start',
        overlayY: 'bottom',
        offsetY: -8,
      },
    ],
    center: [
      {
        originX: 'center',
        originY: 'bottom',
        overlayX: 'center',
        overlayY: 'top',
        offsetY: 8,
      },
      {
        originX: 'center',
        originY: 'top',
        overlayX: 'center',
        overlayY: 'bottom',
        offsetY: -8,
      },
    ],
    end: [
      {
        originX: 'end',
        originY: 'bottom',
        overlayX: 'end',
        overlayY: 'top',
        offsetY: 8,
      },
      {
        originX: 'end',
        originY: 'top',
        overlayX: 'end',
        overlayY: 'bottom',
        offsetY: -8,
      },
    ],
  },
  top: {
    start: [
      {
        originX: 'start',
        originY: 'top',
        overlayX: 'start',
        overlayY: 'bottom',
        offsetY: -8,
      },
      {
        originX: 'start',
        originY: 'bottom',
        overlayX: 'start',
        overlayY: 'top',
        offsetY: 8,
      },
    ],
    center: [
      {
        originX: 'center',
        originY: 'top',
        overlayX: 'center',
        overlayY: 'bottom',
        offsetY: -8,
      },
      {
        originX: 'center',
        originY: 'bottom',
        overlayX: 'center',
        overlayY: 'top',
        offsetY: 8,
      },
    ],
    end: [
      {
        originX: 'end',
        originY: 'top',
        overlayX: 'end',
        overlayY: 'bottom',
        offsetY: -8,
      },
      {
        originX: 'end',
        originY: 'bottom',
        overlayX: 'end',
        overlayY: 'top',
        offsetY: 8,
      },
    ],
  },
  left: {
    start: [
      {
        originX: 'start',
        originY: 'top',
        overlayX: 'end',
        overlayY: 'top',
        offsetX: -8,
      },
      {
        originX: 'end',
        originY: 'top',
        overlayX: 'start',
        overlayY: 'top',
        offsetX: 8,
      },
    ],
    center: [
      {
        originX: 'start',
        originY: 'center',
        overlayX: 'end',
        overlayY: 'center',
        offsetX: -8,
      },
      {
        originX: 'end',
        originY: 'center',
        overlayX: 'start',
        overlayY: 'center',
        offsetX: 8,
      },
    ],
    end: [
      {
        originX: 'start',
        originY: 'bottom',
        overlayX: 'end',
        overlayY: 'bottom',
        offsetX: -8,
      },
      {
        originX: 'end',
        originY: 'bottom',
        overlayX: 'start',
        overlayY: 'bottom',
        offsetX: 8,
      },
    ],
  },
  right: {
    start: [
      {
        originX: 'end',
        originY: 'top',
        overlayX: 'start',
        overlayY: 'top',
        offsetX: 8,
      },
      {
        originX: 'start',
        originY: 'top',
        overlayX: 'end',
        overlayY: 'top',
        offsetX: -8,
      },
    ],
    center: [
      {
        originX: 'end',
        originY: 'center',
        overlayX: 'start',
        overlayY: 'center',
        offsetX: 8,
      },
      {
        originX: 'start',
        originY: 'center',
        overlayX: 'end',
        overlayY: 'center',
        offsetX: -8,
      },
    ],
    end: [
      {
        originX: 'end',
        originY: 'bottom',
        overlayX: 'start',
        overlayY: 'bottom',
        offsetX: 8,
      },
      {
        originX: 'start',
        originY: 'bottom',
        overlayX: 'end',
        overlayY: 'bottom',
        offsetX: -8,
      },
    ],
  },
}

const SWAP_X = { start: 'end', end: 'start', center: 'center' } as const

/**
 * On `top` and `bottom` the popup aligns to the trigger's inline edges, which CDK `start`/`end` already follow in both
 * directions. `left` and `right` are physical sides: CDK reads `start`/`end` through the direction, so in RTL the
 * edges swap, while `offsetX`, always physical, keeps pointing away from the trigger.
 */
export function getNavigationMenuPositions(
  side: UiNavigationMenuSide,
  align: UiNavigationMenuAlign,
  rtl: boolean,
): ConnectedPosition[] {
  const positions = NAVIGATION_MENU_POSITIONS_MAP[side][align]

  if (!rtl || side === 'top' || side === 'bottom') {
    return positions
  }

  return positions.map(position => ({
    ...position,
    originX: SWAP_X[position.originX],
    overlayX: SWAP_X[position.overlayX],
  }))
}
