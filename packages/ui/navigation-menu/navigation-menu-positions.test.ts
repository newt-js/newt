import { NAVIGATION_MENU_POSITIONS_MAP } from './navigation-menu-positions'
import { getNavigationMenuPositions }    from './navigation-menu-positions'

describe('getNavigationMenuPositions', () => {
  it('returns the map untouched in LTR', () => {
    expect(getNavigationMenuPositions('right', 'start', false)).toBe(NAVIGATION_MENU_POSITIONS_MAP['right']['start'])
    expect(getNavigationMenuPositions('left', 'center', false)).toBe(NAVIGATION_MENU_POSITIONS_MAP['left']['center'])
  })

  it('keeps the top and bottom sides on the inline edges in RTL', () => {
    // CDK start/end already follow the overlay direction, so bottom start stays aligned to the inline-start edge.
    expect(getNavigationMenuPositions('bottom', 'start', true)).toBe(NAVIGATION_MENU_POSITIONS_MAP['bottom']['start'])
    expect(getNavigationMenuPositions('top', 'end', true)).toBe(NAVIGATION_MENU_POSITIONS_MAP['top']['end'])
    expect(getNavigationMenuPositions('bottom', 'center', true)).toBe(NAVIGATION_MENU_POSITIONS_MAP['bottom']['center'])
  })

  it('swaps the physical left side to CDK end in RTL and keeps the offset pointing left', () => {
    const [primary, fallback] = getNavigationMenuPositions('left', 'start', true)

    expect(primary).toMatchObject({ originX: 'end', overlayX: 'start', offsetX: -8 })
    expect(fallback).toMatchObject({ originX: 'start', overlayX: 'end', offsetX: 8 })
  })

  it('swaps the physical right side to CDK start in RTL and keeps the offset pointing right', () => {
    const [primary, fallback] = getNavigationMenuPositions('right', 'center', true)

    expect(primary).toMatchObject({ originX: 'start', overlayX: 'end', offsetX: 8 })
    expect(fallback).toMatchObject({ originX: 'end', overlayX: 'start', offsetX: -8 })
  })

  it('does not mutate the shared map', () => {
    getNavigationMenuPositions('left', 'end', true)

    expect(NAVIGATION_MENU_POSITIONS_MAP['left']['end'][0]).toMatchObject({ originX: 'start', overlayX: 'end' })
  })
})
