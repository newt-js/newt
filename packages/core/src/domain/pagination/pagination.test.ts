import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
// --------------------------------------------------------
import type { PageRequest } from './pagination'
import { allPages }         from './pagination'
import { mapPage }          from './pagination'
import { toPage }           from './pagination'

const cursor = (item: { id: string }) => item.id

describe('toPage', () => {
  test('the extra row only says more follow, and the next page starts after the last item', () => {
    expect(toPage([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { size: 2, cursor, total: 10 }))
      .toEqual({ items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'b', total: 10 })
  })

  test('without the extra row, it is the last page and has no cursor', () => {
    expect(toPage([{ id: 'a' }], { size: 2, cursor })).toEqual({ items: [{ id: 'a' }] })
    expect(toPage([], { size: 2, cursor })).toEqual({ items: [] })
  })
})

describe('mapPage', () => {
  test('makes each item another, keeping the cursor and the total', () => {
    expect(mapPage({ items: [{ id: 'a' }, { id: 'b' }], nextCursor: 'b', total: 5 }, item => item.id.toUpperCase()))
      .toEqual({ items: ['A', 'B'], nextCursor: 'b', total: 5 })
  })

  test('leaves out the ones it makes undefined', () => {
    expect(mapPage({ items: [{ user: 'ana' }, { user: 'gone' }] }, access => (access.user === 'gone' ? undefined : access.user)))
      .toEqual({ items: ['ana'] })
  })
})

const ids = Array.from({ length: 250 }, (_, i) => ({ id: String(i).padStart(3, '0') }))

const read = (asked: PageRequest[]) => async (page: PageRequest) => {
  asked.push(page)
  const after = page.cursor ? ids.filter(item => item.id > page.cursor!) : ids
  return toPage(after.slice(0, page.size + 1), { size: page.size, cursor: item => item.id })
}

describe('allPages', () => {
  test('reads every page, a hundred at a time, each where the one before says', async () => {
    const asked: PageRequest[] = []

    expect(await allPages(read(asked))).toEqual(ids)
    expect(asked).toEqual([{ size: 100, cursor: undefined }, { size: 100, cursor: '099' }, { size: 100, cursor: '199' }])
  })

  test('reads pages of the size it is given', async () => {
    const asked: PageRequest[] = []

    expect(await allPages(read(asked), 200)).toEqual(ids)
    expect(asked.map(page => page.size)).toEqual([200, 200])
  })

  test('goes on after a page with nothing left in it, while it has a cursor', async () => {
    const pages = [{ items: [], nextCursor: 'gone' }, { items: [{ id: 'b' }] }]
    const asked: (string | undefined)[] = []

    expect(await allPages(async page => {
      asked.push(page.cursor)
      return pages.shift()!
    })).toEqual([{ id: 'b' }])
    expect(asked).toEqual([undefined, 'gone'])
  })
})
