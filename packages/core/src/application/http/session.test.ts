import { describe }            from 'bun:test'
import { expect }              from 'bun:test'
import { test }                from 'bun:test'
// --------------------------------------------------------
import type { Actor }          from '../../domain/actor/actor'
import { withParams }          from './request'
import { HttpRouter }          from './router/http-router/http-router'
import { bearerAuthenticator } from './session'
import { clearSessionCookie }  from './session'
import { readSessionCookie }   from './session'
import { setSessionCookie }    from './session'

const requestWith = (authorization?: string) => withParams(new Request('http://app.test/', { headers: authorization === undefined ? {} : { authorization } }), {})

function knowing(token: string, actor: Actor) {
  const asked: string[] = []
  const authenticate = bearerAuthenticator(async given => {
    asked.push(given)
    return given === token ? actor : null
  })
  return { as: (authorization?: string) => authenticate(requestWith(authorization)), asked }
}

describe('bearerAuthenticator', () => {
  test('is whose the token is, whatever the case of Bearer and the spaces after it', async () => {
    const { as } = knowing('t0ken', { userId: 'ana' })

    for (const authorization of ['Bearer t0ken', 'bearer t0ken', 'BEARER \tt0ken']) {
      expect(await as(authorization)).toEqual({ userId: 'ana' })
    }
  })

  test('is nobody for a token verify does not know', async () => {
    const { as, asked } = knowing('t0ken', { userId: 'ana' })

    expect(await as('Bearer other')).toBeNull()
    expect(asked).toEqual(['other'])
  })

  test('is nobody, and asks verify nothing, without a bearer token alone', async () => {
    const { as, asked } = knowing('t0ken', { userId: 'ana' })

    for (const authorization of [undefined, '', 'Bearer', 'Bearer ', 'Basic dXNlcjpwYXNz', 'Bearer t0ken extra', 'Bearert0ken', 'Token t0ken']) {
      expect(await as(authorization)).toBeNull()
    }
    expect(asked).toEqual([])
  })

  test('a verify that throws throws: it is not taken for nobody', async () => {
    const authenticate = bearerAuthenticator(async () => {
      throw new Error('the token store is down')
    })

    await expect(authenticate(requestWith('Bearer t0ken'))).rejects.toThrow('the token store is down')
  })
})

describe('clearSessionCookie', () => {
  test('is the same cookie, empty and already gone', async () => {
    const router = new HttpRouter({ public: true })
    router.post('/out', request => {
      clearSessionCookie(request, 'app_session', { secure: true })
      return new Response(null, { status: 204 })
    })

    const cookie = (await router.answer(new Request('http://shop.test/api/out', { method: 'POST', headers: { cookie: '__Host-app_session=token-1' } }))!).headers.get('set-cookie')!

    expect(cookie).toStartWith('__Host-app_session=;')
    for (const part of ['Max-Age=0', 'HttpOnly', 'Secure']) {
      expect(cookie).toContain(part)
    }
  })

  test('given the domain the cookie was set for, it clears that one', async () => {
    const router = new HttpRouter({ public: true })
    router.post('/out', request => {
      clearSessionCookie(request, 'app_session', { secure: true, domain: 'midominio.com' })
      return new Response(null, { status: 204 })
    })

    const cookie = (await router.answer(new Request('http://shop.test/api/out', { method: 'POST' }))!).headers.get('set-cookie')!

    expect(cookie).toContain('Domain=midominio.com')
  })
})

async function cookieOf(secure: boolean, path?: string, domain?: string) {
  const router = new HttpRouter({ public: true })
  router.post('/in', request => {
    setSessionCookie(request, 'app_session', 'token-1', { secure, maxAgeSeconds: 3600, ...(path ? { path } : {}), ...(domain ? { domain } : {}) })
    return new Response(null, { status: 204 })
  })
  return (await router.answer(new Request('http://shop.test/api/in', { method: 'POST' }))!).headers.get('set-cookie')!
}

describe('setSessionCookie', () => {
  test('cannot be read by the page\'s scripts, nor sent by another site\'s requests', async () => {
    const cookie = await cookieOf(true)

    expect(cookie).toStartWith('__Host-app_session=token-1')
    for (const part of ['HttpOnly', 'SameSite=Lax', 'Secure', 'Path=/', 'Max-Age=3600']) {
      expect(cookie).toContain(part)
    }
  })

  test('is sent over plain HTTP only when not secure, as on localhost, and then without __Host-', async () => {
    const cookie = await cookieOf(false)
    expect(cookie).not.toContain('Secure')
    expect(cookie).toStartWith('app_session=token-1')
  })

  test('is __Host- only when it can be: secure, at path / and with no domain', async () => {
    expect(await cookieOf(true, undefined, 'midominio.com')).toStartWith('app_session=')
    expect(await cookieOf(true, '/api/session')).toStartWith('app_session=')
  })

  test('is read back by the name it was set with, whatever it goes by', async () => {
    const router = new HttpRouter({ public: true })
    router.get('/who', request => Response.json(readSessionCookie(request, 'app_session', { secure: true })))
    const read = (cookie: string) => router.answer(new Request('http://shop.test/api/who', { headers: { cookie } }))!.then(response => response!.json())

    expect(await read('__Host-app_session=token-1')).toBe('token-1')
    expect(await read('app_session=planted')).toBeNull()
  })

  test('goes to every subdomain of the domain given, and only to its host without one', async () => {
    expect(await cookieOf(true, undefined, 'midominio.com')).toContain('Domain=midominio.com')
    expect(await cookieOf(true)).not.toContain('Domain=')
  })

  test('goes only to the path given', async () => {
    expect(await cookieOf(true, '/api/session')).toContain('Path=/api/session')
  })
})
