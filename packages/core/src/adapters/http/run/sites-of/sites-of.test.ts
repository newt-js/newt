import { describe }          from 'bun:test'
import { expect }            from 'bun:test'
import { test }              from 'bun:test'
// --------------------------------------------------------
import { HttpRouter }        from '../../router/http-router/http-router'
import type { ContextToRun } from '../run-contexts-options'
import { sitesOf }           from './sites-of'

const named = (name: string) => ({ name }) as ContextToRun['context']

describe('sitesOf', () => {
  const at = (prefix: string) => new HttpRouter({ prefix })

  test('gives each context where it answers, at /<context> and /<context>/api when it has no site', () => {
    const router = at('/boards/api')
    const pages = at('/boards')

    expect(sitesOf([
      { context: named('boards'), router, pages },
      { context: named('auth'), site: { host: 'auth.test', subdomains: true, app: '', api: '/api' } },
    ])).toEqual([
      { name: 'boards', hosts: [], app: '/boards', api: '/boards/api', router, pages },
      { name: 'auth', hosts: ['auth.test', '*.auth.test'], app: '', api: '/api' },
    ])
  })

  test('lets contexts share a host, or the root, at paths of their own, one under another', () => {
    expect(() => sitesOf([
      { context: named('panel'), router: at('/api'), pages: at(''), site: { host: 'studio.test', app: '', api: '/api' } },
      { context: named('auth'), router: at('/auth'), pages: at('/auth'), site: { host: 'studio.test', app: '/auth', api: '/auth' } },
    ])).toThrow('auth\'s pages and its API both answer at studio.test/auth')
    expect(sitesOf([
      { context: named('panel'), router: at('/api'), pages: at(''), site: { app: '', api: '/api' } },
      { context: named('auth'), router: at('/auth'), pages: at('/auth/app'), site: { app: '/auth/app', api: '/auth' } },
    ])).toHaveLength(2)
  })

  test('two contexts at one path of one host stop it', () => {
    expect(() => sitesOf([
      { context: named('panel'), pages: at(''), site: { host: 'midominio.com', app: '', api: '/api' } },
      { context: named('shop'), pages: at(''), site: { host: 'midominio.com', app: '', api: '/shop/api' } },
    ])).toThrow('panel and shop both answer at midominio.com/')
    expect(() => sitesOf([
      { context: named('panel'), router: new HttpRouter(), site: { app: '', api: '/api' } },
      { context: named('shop'), router: new HttpRouter(), site: { app: '/shop', api: '/api' } },
    ])).toThrow('panel and shop both answer at /api')
  })

  test('a path taken at a host is free at any other, and at none', () => {
    expect(sitesOf([
      { context: named('panel'), pages: at(''), site: { host: 'a.test', app: '', api: '/api' } },
      { context: named('shop'), pages: at(''), site: { host: 'b.test', app: '', api: '/api' } },
      { context: named('home'), pages: at(''), site: { app: '', api: '/api' } },
    ])).toHaveLength(3)
  })
})
