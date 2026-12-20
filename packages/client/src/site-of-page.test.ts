import { describe }   from 'bun:test'
import { expect }     from 'bun:test'
import { test }       from 'bun:test'
// --------------------------------------------------------
import { siteOfPage } from './site-of-page'

function pageWith(meta: Record<string, string>): Pick<Document, 'querySelector'> {
  return {
    querySelector: (selector: string) => {
      const name = /name="newt:(\w+)"/.exec(selector)?.[1] ?? ''
      return name in meta ? { getAttribute: () => meta[name] } as unknown as Element : null
    },
  } as Pick<Document, 'querySelector'>
}

describe('siteOfPage', () => {
  test('is where the backend says, in the page', () => {
    expect(siteOfPage(pageWith({ app: '/panel', api: '/panel/api' }))).toEqual({ app: '/panel', api: '/panel/api' })
    expect(siteOfPage(pageWith({ app: '', api: '/api' }))).toEqual({ app: '', api: '/api' })
  })

  test('is the root and /api when the page says nothing', () => {
    expect(siteOfPage(pageWith({}))).toEqual({ app: '', api: '/api' })
  })
})
