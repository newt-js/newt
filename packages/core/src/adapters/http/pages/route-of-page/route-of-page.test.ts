import { describe }    from 'bun:test'
import { expect }      from 'bun:test'
import { test }        from 'bun:test'
// --------------------------------------------------------
import { routeOfPage } from './route-of-page'
import { shapeOf }     from './route-of-page'

describe('routeOfPage', () => {
  test('its folders are its path, and a [param] folder one of its segments', () => {
    expect(routeOfPage('page.tsx', '')).toBe('/')
    expect(routeOfPage('page.tsx', '/auth')).toBe('')
    expect(routeOfPage('contacts/page.tsx', '')).toBe('/contacts')
    expect(routeOfPage('contacts/[contactId]/page.tsx', '/auth')).toBe('/contacts/:contactId')
  })

  test('two params at one place are one path, whatever they are called', () => {
    expect(shapeOf('/contacts/:contactId')).toBe(shapeOf('/contacts/:id'))
  })
})
