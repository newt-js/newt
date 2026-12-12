import { describe }          from 'bun:test'
import { expect }            from 'bun:test'
import { test }              from 'bun:test'
// --------------------------------------------------------
import { MemoryCluster }     from '../../../../application/cluster/memory-cluster/memory-cluster'
import { ContextBase }       from '../../../../application/context/context-base/context-base'
import type { Site }         from '../../../../application/http/site/site'
import { Platform }          from '../../../../application/platform/platform/platform'
import { MemoryDatabase }    from '../../../database/memory/memory-database/memory-database'
import type { ContextToRun } from '../run-contexts-options'
import { sitesOf }           from './sites-of'

const platform = new Platform({ cluster: new MemoryCluster() })

function context(name: string, given: { site?: Site, app?: string } = {}): ContextToRun {
  const base = new ContextBase({ name, platform, database: new MemoryDatabase(), ...given })
  return { name, base, start: () => {}, stopWorker: async () => {}, close: async () => {} }
}

describe('sitesOf', () => {
  test('gives each context where it answers, at /<context> and /<context>/api when it has no site', () => {
    const boards = context('boards', { app: 'dist' })
    const auth = context('auth', { site: { host: 'auth.test', subdomains: true, app: '', api: '/api' } })

    expect(sitesOf([boards, auth])).toEqual([
      { name: 'boards', hosts: [], app: '/boards', api: '/boards/api', router: boards.base.router, frontend: 'dist' },
      { name: 'auth', hosts: ['auth.test', '*.auth.test'], app: '', api: '/api', router: auth.base.router },
    ])
  })

  test('lets contexts share a host, or the root, at paths of their own, one under another', () => {
    expect(() => sitesOf([
      context('panel', { app: 'dist', site: { host: 'studio.test', app: '', api: '/api' } }),
      context('auth', { app: 'dist', site: { host: 'studio.test', app: '/auth', api: '/auth' } }),
    ])).toThrow('auth\'s app and its API both answer at studio.test/auth')
    expect(sitesOf([
      context('panel', { app: 'dist', site: { app: '', api: '/api' } }),
      context('auth', { site: { app: '/auth/app', api: '/auth' } }),
    ])).toHaveLength(2)
  })

  test('two contexts at one path of one host stop it', () => {
    expect(() => sitesOf([
      context('panel', { app: 'dist', site: { host: 'midominio.com', app: '', api: '/api' } }),
      context('shop', { app: 'dist', site: { host: 'midominio.com', app: '', api: '/shop/api' } }),
    ])).toThrow('panel and shop both answer at midominio.com/')
    expect(() => sitesOf([
      context('panel', { site: { app: '', api: '/api' } }),
      context('shop', { site: { app: '/shop', api: '/api' } }),
    ])).toThrow('panel and shop both answer at /api')
  })

  test('a path taken at a host is free at any other, and at none', () => {
    expect(sitesOf([
      context('panel', { app: 'dist', site: { host: 'a.test', app: '', api: '/api' } }),
      context('shop', { app: 'dist', site: { host: 'b.test', app: '', api: '/shop/api' } }),
      context('home', { app: 'dist', site: { app: '', api: '/home/api' } }),
    ])).toHaveLength(3)
  })
})
