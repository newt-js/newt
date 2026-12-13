import { expect }     from 'bun:test'
import { test }       from 'bun:test'
// --------------------------------------------------------
import { hrefTo }     from './href'
import { pagesGenOf } from './href'

type Paths = '/' | '/contacts' | '/contacts/:id' | '/books/:book/pages/:page'

test('href links to a page under its prefix, its params filled in and escaped', () => {
  const href = hrefTo<Paths>('/app')

  expect(href('/contacts')).toBe('/app/contacts')
  expect(href('/contacts/:id', { id: 'a b/c' })).toBe('/app/contacts/a%20b%2Fc')
  expect(href('/books/:book/pages/:page', { book: '1', page: '2' })).toBe('/app/books/1/pages/2')
  expect(href('/')).toBe('/app')
  expect(hrefTo<Paths>('')('/')).toBe('/')
})

test('a path no page has, or a param missing, does not compile', () => {
  const href = hrefTo<Paths>('')

  // @ts-expect-error: no page there
  href('/contact')
  // @ts-expect-error: its id missing
  href('/contacts/:id')
  // @ts-expect-error: not one of its params
  href('/contacts/:id', { name: 'a' })
  // @ts-expect-error: it takes none
  href('/contacts', { id: 'a' })
})

test('pages.gen.ts says the paths, sorted, and gives their href', () => {
  expect(pagesGenOf(['/contacts/:id', '/contacts', '/contacts'], '/app')).toBe([
    '// The paths of these pages, from the folders of their page.tsx: pagesAt writes it, as they change. Never by hand.',
    'import { hrefTo } from \'@newt-js/core/http\'',
    '',
    'export type PagePath =',
    '  | \'/contacts\'',
    '  | \'/contacts/:id\'',
    '',
    '/** A link to one of these pages: `href(\'/contacts/:id\', { id })`. */',
    'export const href = hrefTo<PagePath>(\'/app\')',
    '',
  ].join('\n'))
  expect(pagesGenOf([], '')).toContain('export type PagePath = never')
})
