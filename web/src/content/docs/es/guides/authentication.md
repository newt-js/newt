---
title: Autenticación
description: Cómo sabe el backend quién llama, y cómo un endpoint es público o privado.
sidebar:
  order: 1
---

La autenticación es cómo sabe el backend quién envía una petición. En newt es una función, el autenticador de `src/auth.ts`: lee la petición y devuelve el usuario, o `null`.

## El autenticador

`newt init` escribe `src/auth.ts`:

```ts title="src/auth.ts"
import type { Authenticator } from '@newt-js/core/http'

export const authenticate: Authenticator = async () => null
```

Su tipo, de `@newt-js/core/http`:

```ts
type Authenticator = (request: HttpRequest) => Promise<Actor | null>

interface Actor {
  userId: string
}
```

- Devuelve `{ userId }` cuando la petición viene de alguien que reconoces.
- Devuelve `null` cuando no.
- `request` es una `Request` con `request.cookies` (un `Bun.CookieMap`) y `request.params`.

El que se genera devuelve `null`, así que todos los endpoints privados responden 401 hasta que lo escribas.

## Dónde se usa

Cada contexto se lo da a su router, en su `<contexto>.context.ts`:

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

Todos los contextos importan el mismo `authenticate`, así que una función cubre todo el backend. Un contexto puede llamar a `authenticateWith` con otra.

## Endpoints privados y públicos

Esto es lo que hace el router con cada petición antes de ejecutar tu endpoint:

```mermaid
flowchart TD
  req[Petición] --> origin{¿Escritura desde otro origen?}
  origin -->|sí| r403[403 cross_origin_refused]
  origin -->|no| pub{¿Endpoint público?}
  pub -->|sí| open[El endpoint se ejecuta, sin actor]
  pub -->|no| auth[authenticate]
  auth -->|null| r401[401 not_signed_in]
  auth -->|userId| actor[El endpoint se ejecuta como ese actor]
```

Todos los endpoints son privados por defecto. Antes de ejecutar un endpoint privado, el router llama al autenticador:

- Devuelve `{ userId }`: el endpoint se ejecuta, con ese usuario como [actor](/es/concepts/actor-and-scope/).
- Devuelve `null`, o no hay autenticador: el endpoint no se ejecuta, y la respuesta es un 401.

```json
{"error":"Sign in first","code":"not_signed_in"}
```

Marca un endpoint como público para saltarte el autenticador:

```ts
endpoint.post('/sessions', { public: true, rateLimit: { limit: signIns, by: 'ip' }, body: SignInInput, handler })
```

`public` funciona allí donde van las opciones de ruta:

| Dónde | Se aplica a |
|---|---|
| `endpoint.get(path, { public: true, handler })` | un endpoint |
| `group(prefix, { public: true })` | todos los endpoints del grupo |
| `ContextBase.open({ routes: { public: true }, ... })` | todos los endpoints del contexto |

- Un endpoint público no tiene actor. `currentActor()` lanza un error ahí; `findCurrentActor()` devuelve `undefined`.
- Un endpoint público no puede ser idempotente: el router lanza un error si montas uno con `idempotency`.
- Un endpoint público que escribe lleva un límite de peticiones: la regla de lint [`route-public-rate-limit`](/es/reference/lint/#newtroute-public-rate-limit) lo rechaza sin él.

:::note
Las rutas que sirven los ficheros locales de un contexto, que `ContextBase.open` añade a su router, son públicas. Sus URLs van firmadas con `FILES_SECRET`, y eso es lo que las deja pasar. Consulta [ficheros](/es/concepts/files/).
:::

### Quién puede seguir

La sesión dice quién llama, no dónde puede entrar. Para cerrar un camino, y todo lo que cuelga de él, a quien no puede entrar (un workspace a quien no está en él), dale un guard al router del contexto: consulta [Guards](/es/concepts/http/#guards).

## Tokens bearer

`bearerAuthenticator` lee la cabecera `Authorization: Bearer <token>` y pasa el token a tu función:

```ts title="src/auth.ts"
import { bearerAuthenticator } from '@newt-js/core/http'
// --------------------------------------------------------
import { verifyToken }         from './verify-token'

export const authenticate = bearerAuthenticator(async token => {
  const userId = await verifyToken(token)
  return userId ? { userId } : null
})
```

- `verifyToken` es tuya: comprueba el token y devuelve el id del usuario, o `null`.
- Sin la cabecera, o con otro esquema, devuelve `null` sin llamar a tu función.
- La palabra `Bearer` se reconoce en mayúsculas o minúsculas.

## Cookies de sesión

Una cookie de sesión encaja con un frontend servido por el mismo backend. Dos funciones la escriben, y una la lee:

```ts
setSessionCookie(request, name, value, { secure, maxAgeSeconds, path, domain })
clearSessionCookie(request, name, { secure, path, domain })
readSessionCookie(request, name, { secure, path, domain })
```

| Opción | Significado | Por defecto |
|---|---|---|
| `secure` | enviarla solo por HTTPS | obligatoria |
| `maxAgeSeconds` | cuánto dura | obligatoria |
| `path` | dónde la envía el navegador | `/` |
| `domain` | un dominio cuyos subdominios también la reciben, como `midominio.com` | solo el host que la puso |

- La cookie siempre es `HttpOnly` y `SameSite=Lax`.
- `clearSessionCookie` escribe una cookie vacía con una duración de 0.
- Las dos ponen la cookie en `request.cookies`. El router la añade a la respuesta por ti.
- La cookie se llama `__Host-<nombre>` cuando puede: `secure`, en la ruta `/` y sin `domain`. Así ningún otro host, ni ninguna página por `http`, puede plantar una suya.
- `readSessionCookie` devuelve su valor, o `null`. Léela con las mismas opciones con que se puso, nunca por su nombre.

Un endpoint de inicio de sesión pone la cookie, y el autenticador la lee:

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

No devuelve nada, así que responde 204. `userOfSession` y `sessions.signIn` representan tu propio código: cómo compruebas una contraseña o una sesión lo decides tú.

### Una sesión para los hosts de todos los contextos

Cuando los contextos responden en [sus propios hosts](/es/guides/deploy/#dónde-responde-un-contexto), como `backoffice.midominio.com` y `hr.midominio.com`, una cookie puesta sin `domain` solo va al host que la puso: pasar de uno a otro cierra la sesión. Dale a la cookie el dominio compartido, y todos los subdominios la reciben:

```ts
setSessionCookie(request, SESSION_COOKIE, session, {
  secure: true,
  maxAgeSeconds: 60 * 60 * 24 * 30,
  domain: Bun.env.SESSION_DOMAIN,
})
```

- Léela y bórrala con el mismo `domain`, o el navegador la conserva.
- La cookie dice quién es el usuario, en todas partes. Lo que puede hacer cada uno lo sigue decidiendo cada contexto, en sus casos de uso: tener sesión en `backoffice` no abre `hr`.
- Todos los subdominios de ese dominio reciben la cookie, así que dale solo un dominio cuyos subdominios sean todos tuyos.

:::caution
Una petición que no sea `GET` desde una página de otro origen se rechaza con un 403 (`cross_origin_refused`), salvo que el `cors` del endpoint permita ese origen y la petición no lleve cookies. Las páginas servidas por el mismo backend no se ven afectadas. Un endpoint con `crossOrigin: true` se salta esta comprobación.
:::

## El auth de newt

En vez de escribir tu propio inicio de sesión, usa el de newt: [`newt add auth`](/es/reference/cli/add-auth/) añade `@newt-js/auth`, un proveedor OpenID Connect, como contexto en `src/contexts/auth/`. Después, un contexto inicia la sesión de su gente a través de él, como cliente de una de sus aplicaciones, con `@newt-js/auth/client`, y nunca lee las tablas de auth.

```ts
import { oidcClient } from '@newt-js/auth/client'

const auth = oidcClient({
  issuer: Bun.env.STAFF_AUTH_ISSUER!, // http://staff.localhost:3000/auth/api
  clientId: Bun.env.STAFF_AUTH_CLIENT_ID!,
  clientSecret: Bun.env.STAFF_AUTH_CLIENT_SECRET!,
  redirectUri: 'http://localhost:3000/staff/api/user-sessions/callback',
})
```

| Método | Qué hace |
|---|---|
| `start({ returnTo })` | a dónde de auth mandar al navegador, y el inicio de sesión sellado para una cookie: PKCE, `state` y `nonce` |
| `finish({ query, pending })` | el inicio de sesión con el que vuelve el navegador, comprobado entero: quién entró, su id_token y a dónde ir; o `null` |
| `verifyLogout({ logoutToken })` | a quién cierra la sesión el aviso de auth por back-channel, y hasta cuándo; o `null` |
| `signOutUrl({ idToken })` | a dónde mandar al navegador para cerrar también la sesión de auth |

El contexto guarda lo suyo en dos módulos: `user`, que nace la primera vez que alguien entra, con el `sub` de auth como id, y `user-session`, sus sesiones con su propia cookie. Su callback, en `user-session.api.ts`, llama a un caso de uso de cada uno, porque cada uno guarda solo su módulo:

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

Responde un `Response` propio, una redirección, así que el cliente de la API de la app lo deja fuera: el navegador va ahí por sí mismo.

Y el router del contexto lee su propia cookie, en lugar de `src/auth.ts`:

```ts
base.router.authenticateWith(async request => {
  const token = readSessionCookie(request, SESSION_COOKIE, { secure: SECURE })
  return token ? context.userSession.actorOf(token) : null
})
```

- auth no tiene pantallas: cada app hace las suyas.
- `POST /user-sessions/backchannel-logout`, público y `crossOrigin`, es donde auth dice a quién cerrar la sesión: cuando se le quita el acceso o cambia su contraseña.
- El `docs/newt/contexts.md` que se genera en el backend cuenta el resto: dónde va el cliente, sus adaptadores y cada endpoint.

## El actor en tu código

Mientras se ejecuta un endpoint privado, el usuario que devolvió el autenticador es el actor actual. Sigue siéndolo en cada `await` y en cada caso de uso que llame el endpoint.

| Función | Devuelve |
|---|---|
| `currentActor()` | el actor, o lanza `NoActor` (401) |
| `findCurrentActor()` | el actor, o `undefined` |
| `runAsActor(actor, fn)` | ejecuta `fn` como ese actor |

Las tres vienen de `@newt-js/core`.

- El `userId` del actor se guarda con cada evento que emite la petición.
- Los límites de peticiones cuentan por actor por defecto, y por IP cuando no hay.
- Las claves de idempotencia se guardan por actor.

Consulta [actor y scope](/es/concepts/actor-and-scope/).

## Errores

| Error | Estado | `code` | Cuándo |
|---|---|---|---|
| `NotSignedIn` | 401 | `not_signed_in` | endpoint privado sin sesión |
| `NoActor` | 401 | `not_signed_in` | `currentActor()` sin actor |
| `CrossOriginRefused` | 403 | `cross_origin_refused` | una escritura desde otro origen |

## En los tests

Los tests de módulo generados dan al router su propio autenticador, que apagan para comprobar el 401:

```ts title="src/contexts/tasks/modules/task/task.module.test.ts"
context = testContext({ name: 'tasks', cluster, database })
router = context.base.router
signedIn = true
router.authenticateWith(async () => signedIn ? { userId: 'tester' } : null)
```

Así los tests pasan haga lo que haga `src/auth.ts`. Consulta [testing](/es/guides/testing/).

:::danger
Nunca despliegues un autenticador que acepte un token fijo o a cualquier usuario. Comprueba cada token o sesión contra lo que ha emitido tu backend.
:::
