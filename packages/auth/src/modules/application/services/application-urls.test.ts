import { afterEach }   from 'bun:test'
import { beforeEach }  from 'bun:test'
import { describe }    from 'bun:test'
import { expect }      from 'bun:test'
import { test }        from 'bun:test'
// --------------------------------------------------------
import { accessUrlOf } from './application-urls'
import { signInUrlOf } from './application-urls'

const before = Bun.env.AUTH_APPLICATIONS_URL

beforeEach(() => {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test'
})

afterEach(() => {
  Bun.env.AUTH_APPLICATIONS_URL = before
})

describe('the pages of auth at an application', () => {

  test('are at the root when auth\'s app is', () => {
    expect(signInUrlOf('auth')).toBe('http://auth.test/sign-in')
    expect(accessUrlOf('ws')).toBe('http://ws.auth.test/access')
  })

  test('are in auth\'s app when it is at a path', () => {
    expect(signInUrlOf('auth', '/auth')).toBe('http://auth.test/auth/sign-in')
    expect(accessUrlOf('ws', '/auth/')).toBe('http://ws.auth.test/auth/access')
  })

})
