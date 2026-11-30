import { afterEach } from 'bun:test'
import { describe }  from 'bun:test'
import { expect }    from 'bun:test'
import { test }      from 'bun:test'
// --------------------------------------------------------
import { siteOf }    from './site-of'

const NAMES = ['SALES_HOST', 'SALES_APP', 'SALES_API', 'SALES_ORDERS_APP']

afterEach(() => {
  for (const name of NAMES) {
    delete Bun.env[name]
  }
})

describe('siteOf', () => {
  test('is /<context> and /<context>/api at any host, with nothing given', () => {
    expect(siteOf('sales')).toEqual({ app: '/sales', api: '/sales/api' })
  })

  test('at a host of its own, has its app at the root, and its API at /<context>/api', () => {
    Bun.env.SALES_HOST = 'sales.test'

    expect(siteOf('sales')).toEqual({ host: 'sales.test', app: '', api: '/sales/api' })
  })

  test('takes what .env says, and what is given over it', () => {
    Bun.env.SALES_HOST = 'Sales.Test'
    Bun.env.SALES_APP = '/'
    Bun.env.SALES_API = '/api/'

    expect(siteOf('sales')).toEqual({ host: 'sales.test', app: '', api: '/api' })
    expect(siteOf('sales', { app: '/shop', subdomains: true })).toEqual({ host: 'sales.test', subdomains: true, app: '/shop', api: '/api' })
  })

  test('names a context of two words in .env by its upper case, with _', () => {
    Bun.env.SALES_ORDERS_APP = '/orders'

    expect(siteOf('sales-orders').app).toBe('/orders')
  })

  test('refuses a path that does not start with /', () => {
    Bun.env.SALES_API = 'api'

    expect(() => siteOf('sales')).toThrow('SALES_API is api: a path starts with /')
  })
})
