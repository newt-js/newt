---
title: Authentication
description: How the backend knows who is calling, and how endpoints become public or private.
sidebar:
  order: 1
---

Authentication is how the backend knows who sends a request. In newt it is one function, the authenticator in `src/auth.ts`: it reads the request and returns the user, or `null`.

## The authenticator

`newt init` writes `src/auth.ts`:

```ts title="src/auth.ts"
import type { Authenticator } from '@newt-js/core/http'

export const authenticate: Authenticator = async () => null
```

Its type, from `@newt-js/core/http`:

```ts
type Authenticator = (request: HttpRequest) => Promise<Actor | null>

interface Actor {
  userId: string
}
```

- Return `{ userId }` when the request comes from someone you recognise.
- Return `null` when it does not.
- `request` is a `Request` with `request.cookies` (a `Bun.CookieMap`) and `request.params`.

The generated one returns `null`, so every private endpoint answers 401 until you write it.

## Where it is used

Each context gives it to its router, in its `<context>.context.ts`:

```ts title="src/contexts/tasks/tasks.context.ts"
const base = await ContextBase.open({
  name: 'tasks',
  platform,
  place,
  site,
  database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
  storage: localFiles(),
})
base.router.authenticateWith(authenticate)
```

Every context imports the same `authenticate`, so one function covers the whole backend. A context may call `authenticateWith` with a different one.

## Private and public endpoints

This is what the router does with each request before your endpoint runs:

```mermaid
flowchart TD
  req[Request] --> origin{A write from another origin?}
  origin -->|yes| r403[403 cross_origin_refused]
  origin -->|no| pub{Public endpoint?}
  pub -->|yes| open[Endpoint runs, no actor]
  pub -->|no| auth[authenticate]
  auth -->|null| r401[401 not_signed_in]
  auth -->|userId| actor[Endpoint runs as that actor]
```

Every endpoint is private by default. Before a private endpoint runs, the router calls the authenticator:

- It returns `{ userId }`: the endpoint runs, with that user as the [actor](/concepts/actor-and-scope/).
- It returns `null`, or there is no authenticator: the endpoint does not run, and the answer is a 401.

```json
{"error":"Sign in first","code":"not_signed_in"}
```

Mark an endpoint public to skip the authenticator:

```ts
endpoint.post('/sessions', { public: true, rateLimit: { limit: signIns, by: 'ip' }, body: SignInInput, handler })
```

`public` works wherever route options go:

| Where | Applies to |
|---|---|
| `endpoint.get(path, { public: true, handler })` | one endpoint |
| `group(prefix, { public: true })` | every endpoint of the group |
| `ContextBase.open({ routes: { public: true }, ... })` | every endpoint of the context |

- A public endpoint has no actor. `currentActor()` throws there; `findCurrentActor()` returns `undefined`.
- A public endpoint cannot be idempotent: the router throws when you mount one with `idempotency`.
- A public endpoint that writes takes a rate limit: the lint rule [`route-public-rate-limit`](/reference/lint/#newtroute-public-rate-limit) refuses it without one.

:::note
The routes that serve a context's local files, which `ContextBase.open` adds to its router, are public. Their URLs are signed with `FILES_SECRET`, which is what lets them through. See [files](/concepts/files/).
:::

### Who may go on

Signing in says who calls, not what they may enter. To close a path, and all that hangs from it, to those who may not enter (a workspace to whoever is not in it), give the context's router a guard: see [Guards](/concepts/http/#guards).

## Bearer tokens

`bearerAuthenticator` reads the `Authorization: Bearer <token>` header and hands the token to your function:

```ts title="src/auth.ts"
import { bearerAuthenticator } from '@newt-js/core/http'
// --------------------------------------------------------
import { verifyToken }         from './verify-token'

export const authenticate = bearerAuthenticator(async token => {
  const userId = await verifyToken(token)
  return userId ? { userId } : null
})
```

- `verifyToken` is yours: it checks the token and returns the user's id, or `null`.
- Without the header, or with another scheme, it returns `null` without calling your function.
- The word `Bearer` is matched in any case.

## Session cookies

A session cookie suits a frontend served by the same backend. Two helpers write it, and one reads it:

```ts
setSessionCookie(request, name, value, { secure, maxAgeSeconds, path, domain })
clearSessionCookie(request, name, { secure, path, domain })
readSessionCookie(request, name, { secure, path, domain })
```

| Option | Meaning | Default |
|---|---|---|
| `secure` | send it over HTTPS only | required |
| `maxAgeSeconds` | how long it lasts | required |
| `path` | where the browser sends it | `/` |
| `domain` | a domain whose subdomains get it too, such as `midominio.com` | only the host that set it |

- The cookie is always `HttpOnly` and `SameSite=Lax`.
- `clearSessionCookie` writes an empty cookie with a max age of 0.
- Both set the cookie on `request.cookies`. The router adds it to the response for you.
- The cookie is named `__Host-<name>` when it can be: `secure`, at path `/` and with no `domain`. Then no other host, and no page over `http`, can plant one of its own.
- `readSessionCookie` returns its value, or `null`. Read it with the same options it was set with, never by its name.

A sign-in endpoint sets the cookie, and the authenticator reads it:

```ts title="src/auth.ts"
import type { Authenticator } from '@newt-js/core/http'
import { readSessionCookie }  from '@newt-js/core/http'
// --------------------------------------------------------
import { userOfSession }      from './user-of-session'

export const SESSION_COOKIE = 'session'

export const authenticate: Authenticator = async request => {
  const session = readSessionCookie(request, SESSION_COOKIE, { secure: true })
  const userId = session ? await userOfSession(session) : null
  return userId ? { userId } : null
}
```

```ts
import { endpoint }         from '@newt-js/core/http'
import { setSessionCookie } from '@newt-js/core/http'

endpoint.post('/sessions', {
  public: true,
  rateLimit: { limit: signIns, by: 'ip' },
  body: SignInInput,
  handler: async ({ body, request }) => {
    const session = await sessions.signIn(body)
    setSessionCookie(request, SESSION_COOKIE, session, {
      secure: true,
      maxAgeSeconds: 60 * 60 * 24 * 30,
    })
  },
})
```

It returns nothing, so it answers 204. `userOfSession` and `sessions.signIn` stand for your own code: how you check a password or a session is up to you.

### One sign-in for every context's host

When contexts answer at [their own hosts](/guides/deploy/#where-a-context-answers), such as `backoffice.midominio.com` and `hr.midominio.com`, a cookie set without `domain` goes only to the host that set it: moving from one to the other signs the user out. Give the cookie the shared domain, and every subdomain gets it:

```ts
setSessionCookie(request, SESSION_COOKIE, session, {
  secure: true,
  maxAgeSeconds: 60 * 60 * 24 * 30,
  domain: Bun.env.SESSION_DOMAIN,
})
```

- Read it and clear it with the same `domain`, or the browser keeps it.
- The cookie says who the user is, everywhere. What each one may do is still each context's to decide, in its use cases: being signed in to `backoffice` does not open `hr`.
- Every subdomain of that domain gets the cookie, so give it only a domain whose subdomains are all yours.

:::caution
A request other than `GET` from a page of another origin is refused with a 403 (`cross_origin_refused`), unless the endpoint's `cors` allows that origin and the request carries no cookie. Pages served by the same backend are not affected. An endpoint with `crossOrigin: true` skips this check.
:::

## newt's auth

Instead of writing your own sign-in, use newt's: [`newt add auth`](/reference/cli/add-auth/) adds `@newt-js/auth`, an OpenID Connect provider, as a context in `src/contexts/auth/`. A context then signs its people in through it, as a client of one of its applications, with `@newt-js/auth/client`, and never reads auth's tables.

```ts
import { oidcClient } from '@newt-js/auth/client'

const auth = oidcClient({
  issuer: Bun.env.STAFF_AUTH_ISSUER!, // http://staff.localhost:3000/auth/api
  clientId: Bun.env.STAFF_AUTH_CLIENT_ID!,
  clientSecret: Bun.env.STAFF_AUTH_CLIENT_SECRET!,
  redirectUri: 'http://localhost:3000/staff/api/user-sessions/callback',
})
```

| Method | What it does |
|---|---|
| `start({ returnTo })` | where in auth to send the browser, and the sign-in sealed for a cookie: PKCE, `state` and `nonce` |
| `finish({ query, pending })` | the sign-in the browser comes back with, checked whole: who signed in, its id_token, and where to go; or `null` |
| `verifyLogout({ logoutToken })` | who auth's back-channel logout signs out, and until when; or `null` |
| `signOutUrl({ idToken })` | where to send the browser to sign out of auth too |

The context keeps what is its own in two modules: `user`, made the first time someone signs in, with auth's `sub` as its id, and `user-session`, its sessions by their own cookie. Its callback, in `user-session.api.ts`, runs one use case of each, as each saves only its module:

```ts
endpoint.get('/user-sessions/callback', {
  public: true,
  rateLimit: { limit: callbacks, by: 'ip' },
  handler: async ({ request }) => {
    const query = Object.fromEntries(new URL(request.url).searchParams)
    const pending = readSessionCookie(request, PENDING_COOKIE, { secure: SECURE })
    clearSessionCookie(request, PENDING_COOKIE, { secure: SECURE })
    const { user, idToken, returnTo } = await userSessions.finish({ query, pending })
    const signedIn = await users.signIn(user)
    const { session, token } = await userSessions.open({ userId: signedIn.id, idToken })
    setSessionCookie(request, SESSION_COOKIE, token, { secure: SECURE, maxAgeSeconds: secondsUntil(session.expiresAt) })
    return new Response(null, { status: 302, headers: { location: returnTo } })
  },
})
```

It answers a `Response` of its own, a redirect, so the app's API client leaves it out: the browser goes there itself.

And the context's router reads its own cookie, in place of `src/auth.ts`:

```ts
base.router.authenticateWith(async request => {
  const token = readSessionCookie(request, SESSION_COOKIE, { secure: SECURE })
  return token ? context.userSession.actorOf(token) : null
})
```

- auth has no screens: each app makes its own.
- `POST /user-sessions/backchannel-logout`, public and `crossOrigin`, is where auth says who signs out: when their access is taken away, or their password changes.
- The generated `docs/newt/contexts.md` of the backend tells the rest: where the client goes, its adapters, and each endpoint.

## The actor in your code

While a private endpoint runs, the user the authenticator returned is the current actor. It stays the actor through every `await` and every use case the endpoint calls.

| Function | Returns |
|---|---|
| `currentActor()` | the actor, or throws `NoActor` (401) |
| `findCurrentActor()` | the actor, or `undefined` |
| `runAsActor(actor, fn)` | runs `fn` as that actor |

All three come from `@newt-js/core`.

- The actor's `userId` is saved with every event the request emits.
- Rate limits count by actor by default, and by IP when there is none.
- Idempotency keys are kept per actor.

See [actor and scope](/concepts/actor-and-scope/).

## Errors

| Error | Status | `code` | When |
|---|---|---|---|
| `NotSignedIn` | 401 | `not_signed_in` | a private endpoint, nobody signed in |
| `NoActor` | 401 | `not_signed_in` | `currentActor()` with no actor |
| `CrossOriginRefused` | 403 | `cross_origin_refused` | a write from another origin |

## In tests

The generated module tests give the router an authenticator of their own, which they switch off to check the 401:

```ts title="src/contexts/tasks/modules/task/task.module.test.ts"
context = testContext({ name: 'tasks', cluster, database })
router = context.base.router
signedIn = true
router.authenticateWith(async () => signedIn ? { userId: 'tester' } : null)
```

So the tests pass whatever `src/auth.ts` does. See [testing](/guides/testing/).

:::danger
Never ship an authenticator that accepts a fixed token or any user. Check every token or session against what your backend issued.
:::
