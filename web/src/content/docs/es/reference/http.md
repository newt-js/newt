---
title: API HTTP
description: Todo lo que exporta @newt-js/core/http, con sus opciones y valores por defecto.
sidebar:
  order: 2
---

`@newt-js/core/http` es la parte de newt que convierte peticiones HTTP en llamadas a tus casos de uso y ejecuta tus contextos en un servidor de Bun. Te sirve cuando escribes endpoints o cambias cómo arranca el servidor. Para las ideas que hay detrás, lee [HTTP y endpoints](/es/concepts/http/).

```ts
import { endpoint }        from '@newt-js/core/http'
import { group }           from '@newt-js/core/http'
import { PageQuery }       from '@newt-js/core/http'
import { pageRequestFrom } from '@newt-js/core/http'
import { HttpRouter }      from '@newt-js/core/http'
import { runContexts }     from '@newt-js/core/http'
import { siteOf }          from '@newt-js/core/http'
```

## Endpoints

Un módulo declara sus endpoints en `<módulo>.api.ts`, su contexto los junta en `<contexto>.api.ts`, y el router del contexto los monta: mira [HTTP y endpoints](/es/concepts/http/).

### endpoint

`endpoint.get`, `.post`, `.put`, `.patch` y `.delete`: `(path, spec: EndpointSpec) => Endpoint`. Un endpoint en ese método y camino, en la raíz de la API.

```ts
endpoint.patch('/tasks/:id', {
  body: TaskRenameInput.omit({ id: true }),
  handler: ({ params, body }) => tasks.rename({ id: params.id, ...body }),
})
```

`EndpointSpec` es cada [opción de ruta](#opciones-de-ruta) más:

| Campo | Tipo | Por defecto | Qué es |
|---|---|---|---|
| `body` | schema de zod | ninguno | Valida el cuerpo JSON antes del handler. Si no es válido → 400 `validation` con sus issues. |
| `query` | schema de zod | ninguno | Valida la query string, un objeto de strings, antes del handler. |
| `status` | `number` | 200, o 204 sin respuesta | El estado de la respuesta. |
| `handler` | `(input: EndpointInput) => Output \| Promise<Output>` | obligatorio | Llama a los casos de uso. Lo que devuelve se responde como JSON; `undefined`, sin cuerpo. Un `Response` propio se responde tal cual, y queda fuera del tipo de la API para sus clientes. |

`EndpointInput<Path, Query, Body>` es `{ params, query, body, request }`: los parámetros del camino, con tipos sacados de él, la query y el cuerpo validados por sus schemas (`undefined` sin schema), y el propio [`HttpRequest`](#httprequest).

### group

`group(prefix, options?: GroupOptions<Prefix>) => EndpointGroup<Prefix>`. Endpoints bajo un camino común: el grupo tiene los mismos verbos que `endpoint`, cuyos caminos van bajo su prefijo y cuyos handlers reciben también sus parámetros, y `group(prefix, options?)`, un grupo dentro de él. Sus opciones son las de [`HttpGroup`](#httpgroup), `middleware` incluido, para cada endpoint escrito en él.

```ts
const item = group('/tasks/:taskId')
item.get('/comments', { handler: ({ params }) => comments.ofTask(params.taskId) }) // GET /tasks/:taskId/comments
```

La api de un módulo devuelve sus grupos, `collection` e `item`, para que los módulos que cuelgan de él escriban en ellos sus endpoints: mira [Recursos anidados](/es/concepts/services-and-deps/#recursos-anidados).

### Api

`Api = readonly Endpoint[]`: la API de un contexto, lo que devuelve `<contexto>.api.ts` y recibe `router.mount`. Su tipo, `ReturnType<typeof tasksApi>`, es del que saca sus tipos el `apiClient` de sus apps (mira [@newt-js/angular](/es/reference/angular/)). Cada `Endpoint` guarda su método, su camino, su ruta y sus opciones.

## HttpRouter

Las rutas de un contexto. Cada contexto tiene su propio router: lo hace su [`ContextBase`](/es/reference/core/#contextbase) en el camino de API y el host de su sitio, con las opciones `routes` que recibe, su base de datos y su reloj, y lo guarda en `base.router`.

```ts title="src/contexts/tasks/tasks.context.ts"
const site = siteOf('tasks')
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

### Opciones del constructor

`new HttpRouter(options?: HttpRouterOptions)`. `HttpRouterOptions` son todas las [opciones de ruta](#opciones-de-ruta) (valen como valor por defecto de cada ruta) y además:

| Opción | Tipo | Por defecto | Qué hace |
|---|---|---|---|
| `prefix` | `string` | `'/api'` | Va delante de cada ruta. El router de un contexto lleva el camino de API de su sitio, `/<contexto>/api` salvo que el sitio diga otro. `''` para ninguno. |
| `host` | `string` | ninguno | El host propio del contexto, si responde en uno: `publicUrl()` está ahí, no en `PUBLIC_URL`. |
| `database` | `Pick<Database, 'records'>` | ninguna | Guarda las respuestas de las rutas idempotentes (tabla `newt_idempotency_key`). Obligatoria si alguna ruta es idempotente. La base de un contexto le da a su router su propia base de datos. |
| `clock` | `Clock` | reloj del sistema | La hora con la que caducan las claves de idempotencia. |

### Métodos

| Miembro | Firma | Qué hace |
|---|---|---|
| `prefix` | `readonly string` | El prefijo dado, o `'/api'`. |
| `host` | `readonly string \| undefined` | El host dado. |
| `publicUrl` | `() => string` | Dónde responden sus rutas desde fuera, prefijo incluido: en su `host`, con el esquema de `PUBLIC_URL`, o si no en `PUBLIC_URL`. Se lee en cada llamada. |
| `authenticateWith` | `(authenticator: Authenticator) => void` | Indica quién identifica las peticiones. Sin él, toda ruta privada responde 401. |
| `guard` | `(path, guard: RouteGuard<Path>) => void` | Indica quién puede seguir en un camino y en lo que cuelga de él: `guard` lanza un error para rechazar. Lanza un error si no hay ninguna ruta ahí, o si el camino lleva `*`. Se da en el `initialize` del contexto, después de sus módulos. Consulta [Guards](/es/concepts/http/#guards). |
| `mount` | `(api: Api) => void` | Registra cada endpoint de una API en su método y camino, con sus opciones; uno escrito en un grupo, en ese grupo de este router. El contexto lo llama en su constructor: `base.router.mount(tasksApi(modules))`. |
| `get` `post` `put` `patch` `delete` | `(path, route: HttpRoute<Path>, options?: RouteOptions) => void` | Registra una ruta a mano, como hacen el almacenamiento y la auth de newt. Lanza un error si el mismo método y ruta se registran dos veces. |
| `group` | `(prefix, options?: GroupOptions<Prefix>) => HttpGroup<Prefix>` | Rutas bajo un mismo camino que comparten middleware y opciones. |
| `answer` | `(request: Request) => Promise<Response> \| null` | Responde a una petición. `null` si ninguna ruta coincide y el camino está fuera del prefijo. |
| `match` | `(request: Request) => PathPattern \| null` | El patrón de la ruta a la que llegaría una petición. |
| `paths` | `() => string[]` | Todos los caminos registrados, más el prefijo y `prefijo/*`. |
| `largestBody` | `() => number` | El mayor `maxBodyBytes` de sus rutas. |

Con `answer` también llaman los tests de módulo a los endpoints sin servidor:

```ts
const response = await router.answer(
  new Request(`http://backend.test/tasks/api/tasks/${id}`),
)
```

### Caminos

| Pieza | Ejemplo | Coincide con |
|---|---|---|
| Fija | `/tasks` | Ese segmento exacto. |
| Parámetro | `/tasks/:id` | Un segmento no vacío, que lees en `request.params.id` (ya decodificado). |
| Resto | `/files/*` | Uno o más segmentos. Solo al final. |

Un camino empieza por `/` (o es `''`). Si coinciden varias rutas, gana el segmento fijo sobre el parámetro, y el parámetro sobre `*`.

Lo que el router responde por su cuenta:

| Caso | Respuesta |
|---|---|
| Camino bajo el prefijo sin ruta | 404, código `route_not_found` |
| Camino conocido, método no registrado | 405, código `method_not_allowed`, con cabecera `Allow` |
| `HEAD` en un camino con `GET` | La respuesta del `GET` sin cuerpo |
| `OPTIONS` en una ruta con `cors` | 204 con las cabeceras CORS de la petición previa (*preflight*) |

Este es el orden de las comprobaciones por las que pasa una petición, del router a tu ruta:

```mermaid
flowchart TD
  request["Petición"] --> path{"¿Camino de una ruta?"}
  path -->|"no, bajo el prefijo"| notFound["404 route_not_found"]
  path -->|"no, fuera del prefijo"| none["null: el servidor prueba sus otros routers, y luego sus frontends"]
  path -->|"sí"| method{"¿Su método?"}
  method -->|"no"| other["HEAD ejecuta GET, OPTIONS con cors 204, si no 405"]
  method -->|"sí"| body["Tamaño del cuerpo y JSON"]
  body --> origin["Mismo origen, salvo GET"]
  origin --> signIn["Identificación, salvo public"]
  signIn --> limits["Límites de frecuencia, guards, luego idempotencia en POST"]
  limits --> route["Tu ruta"]
```

Cualquier error lanzado por el camino se convierte en respuesta con el `onError` de la ruta. [Lo que hace cada ruta](#lo-que-hace-cada-ruta) lista cada paso.

### RouteGuard

`RouteGuard<Path> = (request: HttpRequest<Path>) => void | Promise<void>`. Lanza un error para rechazar, y lo que devuelve no se lee.

### HttpGroup

`router.group(prefix, options?)` devuelve un `HttpGroup` con `get`, `post`, `put`, `patch`, `delete` y `group`, con las mismas firmas que el router. Cada camino es el prefijo del grupo más el suyo. Sus opciones son las [de sus rutas](#opciones-de-ruta) más `middleware`, que se ejecuta después de identificar al usuario y antes de la ruta:

```ts
const reports = router.group('/reports', {
  middleware: async (request, next) => {
    const response = await next()
    return response
  },
  maxBodyBytes: 64 * 1024,
})
reports.get('/overdue', async () => Response.json({ items: [] }))
```

Un grupo de un grupo va debajo de él: su camino es el de los dos, su middleware se ejecuta después del de fuera, y lleva las opciones del de fuera salvo las que diga él.

`Middleware<Prefix> = (request: HttpRequest<Prefix>, next: () => Promise<Response>) => Response | Promise<Response>`.

## Opciones de ruta

Las `RouteOptions` van en un endpoint (o una ruta), un grupo o el router. Las del endpoint ganan a las del grupo, y las del grupo a las del router. Los límites de frecuencia, en cambio, se suman: mira [`rateLimit`](#límites-de-frecuencia).

| Opción | Tipo | Por defecto | Qué hace |
|---|---|---|---|
| `public` | `boolean` | `false` | Cualquiera puede llamarla: no pide identificarse. |
| `maxBodyBytes` | `number` | `1048576` (1 MiB) | Cuerpo más grande que acepta. Más largo → 413. |
| `rateLimit` | `HttpRateLimit \| HttpRateLimit[] \| false` | ninguno | Limita cuántas veces se llama. `false` quita los del router y el grupo. |
| `idempotency` | `true \| { ttlMs?: number } \| false` | `false` | Un `POST` enviado dos veces con la misma `Idempotency-Key` se ejecuta una vez. |
| `cors` | `Cors` | ninguno | Deja que páginas de otros orígenes la llamen. |
| `crossOrigin` | `boolean` | `false` | Desactiva la comprobación de mismo origen en esta ruta. |
| `onError` | `ErrorHandler` | `toErrorResponse` | Convierte un error lanzado en una respuesta. |

```ts
router.put(`${path}/*`, request => storage.handler(request), {
  public: true,
  maxBodyBytes: 100 * 1024 * 1024,
})
```

### Lo que hace cada ruta

Cada ruta registrada se envuelve, de fuera hacia dentro:

1. Pone `cache-control: no-store` si la respuesta no trae `cache-control`.
2. Añade a la respuesta las cookies puestas en `request.cookies`.
3. Añade las cabeceras CORS (si hay `cors`).
4. Comprueba el tamaño del cuerpo, lee el JSON y convierte los errores en respuestas.
5. Comprobación de mismo origen, en todos los métodos menos `GET` (salvo con `crossOrigin`).
6. Identificación, salvo con `public`.
7. Límites de frecuencia.
8. Los guards de su camino.
9. Idempotencia, solo en `POST`.

### Comprobación de mismo origen

Una petición que cambia algo (`POST`, `PUT`, `PATCH`, `DELETE`) se rechaza con 403 `cross_origin_refused` si viene de una página de otro origen, salvo que el `cors` de la ruta permita ese origen y la petición no lleve cookies. Cuenta como mismo origen si `Sec-Fetch-Site` es `same-origin` o `none`, si no trae cabecera `Origin`, o si el host de `Origin` es el host de la petición.

### Cors

```ts
type Cors = {
  origin: '*' | string[]
  headers?: string[]
  expose?: string[]
  maxAge?: number
}
```

| Campo | Por defecto | Qué hace |
|---|---|---|
| `origin` | — | `'*'` o los orígenes permitidos. Con una lista, las respuestas llevan `Vary: origin`. |
| `headers` | ninguno | Cabeceras de petición permitidas (`Access-Control-Allow-Headers`). |
| `expose` | ninguno | Cabeceras de respuesta que la página puede leer (`Access-Control-Expose-Headers`). |
| `maxAge` | `86400` | Segundos que el navegador guarda la respuesta previa. |

### Límites de frecuencia

```ts
type HttpRateLimit = {
  limit: RateLimit
  by?: 'actor' | 'ip' | ((request: HttpRequest) => string | null)
}
```

| `by` | Cuenta por |
|---|---|
| `'actor'` (por defecto) | Usuario identificado; la IP del cliente si no hay nadie. |
| `'ip'` | IP del cliente (mira `trustProxy` en las [opciones de serve](#opciones-de-serve)). |
| función | La clave que devuelve; `null` se salta este límite. |

Un `RateLimit` se crea con `base.rateLimits.define('<módulo>.<nombre>', { limit, windowMs })` (mira [@newt-js/core](/es/reference/core/)). Se aplican los límites del router, del grupo y de la ruta; uno con el mismo nombre cuenta una vez. Las respuestas llevan `ratelimit-limit` y `ratelimit-remaining` del límite más cercano a agotarse. Al pasarse → 429 `too_many_requests` con cabecera `retry-after` en segundos.

```ts
const create = base.rateLimits.define('task.create', {
  limit: 10,
  windowMs: 60_000,
})
endpoint.post('/tasks', {
  body: TaskCreateInput,
  rateLimit: { limit: create },
  handler: ({ body }) => tasks.create(body),
})
```

### Idempotencia

Con `idempotency` en una ruta `POST`, el cliente puede enviar la cabecera `Idempotency-Key`. Se guarda la primera respuesta y se devuelve igual a cada reintento con la misma clave.

| Regla | Valor |
|---|---|
| Se aplica a | Rutas `POST`, con cabecera `Idempotency-Key`, de un usuario identificado. Si no, la ruta se ejecuta como siempre. |
| La clave es por | Usuario + camino + clave. |
| Se guarda durante | `ttlMs`, 24 horas por defecto. |
| Respuesta repetida | Mismo estado, cuerpo y cabeceras principales, más `idempotent-replayed: true`. |
| No se guardan | Las 5xx (la clave queda libre para reintentar). |
| Se guardan sin cuerpo | Las de más de 1 MiB o `text/event-stream`: un reintento recibe 409 `idempotency_answer_not_kept`. |
| Misma clave, otro cuerpo | 422 `idempotency_key_reused`. |
| Misma clave, la primera aún en curso | 409 `idempotency_key_in_use`. |

:::caution
Registrar una ruta idempotente lanza un error si el router no tiene `database` o si la ruta es `public`. El router de un contexto ya tiene su base de datos: se la da su `ContextBase`. Un router hecho a mano necesita `database` en `new HttpRouter`.
:::

## Peticiones

### HttpRequest

```ts
type HttpRequest<Path extends string = string> = Request & {
  readonly params: ParamsOf<Path>
  readonly cookies: Bun.CookieMap
}
```

`params` toma su tipo del camino: `'/tasks/:id'` da `{ id: string }`. `HttpRoute<Path> = (request: HttpRequest<Path>) => Response | Promise<Response>`. `HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'`.

Dentro de una ruta, `request.json()` lanza 415 `unsupported_media_type` si el `content-type` no es JSON (`application/json` o `application/*+json`), y 400 `malformed_body` si el JSON no se puede leer. `request.formData()` lanza 400 `malformed_body` si no se puede leer.

### Ayudas para la entrada

| Función | Firma | Devuelve |
|---|---|---|
| `bodyOf` | `(request: Request) => Promise<Unchecked>` | El cuerpo JSON, sin comprobar, para una ruta escrita a mano. Un endpoint lleva `body` en su lugar. |
| `queryOf` | `(request: Request) => Unchecked` | La query string como objeto plano, para una ruta escrita a mano. Un endpoint lleva `query` en su lugar. |
| `pageRequestFrom` | `(request: Request) => PageRequest` | `{ size, cursor }` a partir de `?size=&cursor=`, para una ruta escrita a mano. `size` vale 20 por defecto y se queda entre 1 y 100. |
| `PageQuery` | schema de zod | `size` y `cursor`, los dos opcionales, para la `query` de una lista: `PageQuery.extend({ q: z.string().optional() })`. No rechaza ninguno, y los parsea en la `PageRequest` que recibe un caso de uso, como `pageRequestFrom`: `({ query: { q, ...page } }) => tasks.search(q, page)`. |
| `clientIp` | `(request: Request) => string \| null` | La IP del cliente, tal como la vio el servidor (mira `trustProxy`). |
| `requestHost` | `(request: Request) => string \| null` | El host pedido, en minúsculas (`X-Forwarded-Host` si es de confianza). |

`Unchecked` es `any`.

```ts title="src/contexts/tasks/modules/task/task.api.ts"
endpoint.get('/tasks', {
  query: PageQuery,
  handler: ({ query }) => tasks.paginate({}, query),
})
```

## Identificación

| Export | Firma | Qué hace |
|---|---|---|
| `Authenticator` | `(request: HttpRequest) => Promise<Actor \| null>` | Dice quién llama. `null` es nadie: los endpoints privados responden 401 `not_signed_in`. |
| `bearerAuthenticator` | `(verify: (token: string) => Promise<Actor \| null>) => Authenticator` | Lee `Authorization: Bearer <token>` y pasa el token a `verify`. |
| `setSessionCookie` | `(request, name, value, { secure, maxAgeSeconds, path?, domain? }) => void` | Pone una cookie `HttpOnly` y `SameSite=Lax`. `path` vale `/` por defecto. Se llama `__Host-<name>` cuando puede: `secure`, en el camino `/` y sin `domain`. |
| `readSessionCookie` | `(request, name, { secure, path?, domain? }) => string \| null` | El valor de esa cookie, leído con las mismas opciones; `null` si el navegador no envió ninguna. |
| `clearSessionCookie` | `(request, name, { secure, path?, domain? }) => void` | Borra esa cookie. |
| `sessionCookieName` | `(name, { secure, path?, domain? }) => string` | El nombre con el que va la cookie: `__Host-<name>` o `name`. |
| `SessionCookieOptions` | `{ secure: boolean, maxAgeSeconds: number, path?: string, domain?: string | undefined }` | |

```ts title="src/auth.ts"
export const authenticate: Authenticator = async () => null
```

:::note
El `authenticate` que `newt init` escribe en `src/auth.ts` devuelve `null` hasta que lo completas, así que toda ruta que no sea `public` responde 401.
:::

Mira [Autenticación](/es/guides/authentication/).

## Errores y códigos de estado

Un error lanzado se convierte en una respuesta JSON según su `kind`:

| `kind` | Estado | Lo lanzan (ejemplos) |
|---|---|---|
| `validation` | 400 | `ValidationError`, `MalformedBody` |
| `unauthorized` | 401 | `UnauthorizedError`, `NotSignedIn` |
| `forbidden` | 403 | `ForbiddenError`, `CrossOriginRefused` |
| `not_found` | 404 | `NotFoundError`, `RouteNotFound` |
| `method_not_allowed` | 405 | `MethodNotAllowed` |
| `conflict` | 409 | `ConflictError`, `IdempotencyKeyInUse`, `IdempotencyAnswerNotKept` |
| `too_large` | 413 | `PayloadTooLarge` |
| `unsupported_media_type` | 415 | `UnsupportedMediaType` |
| `unprocessable` | 422 | `IdempotencyKeyReused` |
| `too_many_requests` | 429 | `TooManyRequests` (añade `retry-after`) |

Un error de zod (`ZodError`) responde 400 con código `validation` y sus `issues`. Cualquier otro error responde 500 `{ "error": "Something went wrong", "code": "internal" }` y queda en el log.

```ts
type ErrorBody = {
  error: string
  code: string
  params?: Record<string, unknown>
  issues?: unknown[]
}
```

```json
{ "error": "There is no such task", "code": "task.not_found" }
```

### Errores de este paquete

| Clase | Estado | `code` | `params` |
|---|---|---|---|
| `MalformedBody` | 400 | `malformed_body` | |
| `NotSignedIn` | 401 | `not_signed_in` | |
| `CrossOriginRefused` | 403 | `cross_origin_refused` | |
| `RouteNotFound` | 404 | `route_not_found` | `method`, `path` |
| `MethodNotAllowed` | 405 | `method_not_allowed` | `method`, `path` |
| `IdempotencyKeyInUse` | 409 | `idempotency_key_in_use` | |
| `IdempotencyAnswerNotKept` | 409 | `idempotency_answer_not_kept` | `status` |
| `PayloadTooLarge` | 413 | `payload_too_large` | `maxBytes` |
| `UnsupportedMediaType` | 415 | `unsupported_media_type` | |
| `IdempotencyKeyReused` | 422 | `idempotency_key_reused` | |

### Funciones de errores

| Export | Firma | Qué hace |
|---|---|---|
| `toErrorResponse` | `(error: unknown) => Response` | El `onError` por defecto, con la correspondencia de [Errores y códigos de estado](#errores-y-códigos-de-estado). |
| `toOauthErrorResponse` | `(error, fallback: string, codes?: Record<string, string>) => Response` | La misma correspondencia, pero con cuerpo OAuth `{ error, error_description }` y `cache-control: no-store`. `codes` traduce tus códigos a los de OAuth; si no está, usa `fallback`. |
| `statusOf` | `(kind: string) => number \| null` | El estado de un `kind`, o `null`. |
| `ErrorHandler` | `(error: unknown, request: Request) => Response \| Promise<Response>` | El tipo de `onError`. |
| `handle` | `(route, onError?, maxBodyBytes?) => HttpRoute` | Envuelve una ruta con las comprobaciones del cuerpo y el manejo de errores. El router ya lo hace por ti. |

## Ejecutar contextos

### runContexts

`runContexts(contexts: ContextToRun[], options?: RunContextsOptions): RunningContexts` arranca tus contextos: su servidor, sus workers y sus tareas programadas.

```ts title="src/index.ts"
const platform = new Platform()
const contexts = await openContexts(platform, data)
return runContexts(contexts, {
  platformWithoutContexts: platform,
  serve: { port, development: DEVELOPMENT },
})
```

`ContextToRun` es `Pick<BoundedContext, 'name' | 'base' | 'start' | 'stopWorker' | 'close'>`: el contexto que devuelve cada `open`. `runContexts` lee de su [`ContextBase`](/es/reference/core/#contextbase) lo que sirve:

| De la base | Qué es |
|---|---|
| `base.router` | Sus rutas, servidas por el servidor compartido (`options.serve`), en el camino de API de su sitio. |
| `base.apps` | Sus apps, construidas aparte, cada una `{ path, app }` servida en `path` bajo el camino de app de su sitio: la carpeta donde se construyó, o la dirección de su servidor de desarrollo. Sus páginas reciben `<meta name="newt:app">` con el camino entero de la app y `<meta name="newt:api">` con el de su API, para que el frontend nunca los adivine. |
| `base.files` | Sus carpetas servidas tal cual, cada una `{ path, folder }` en `path` bajo el camino de app de su sitio: un fichero que existe, el `index.html` de una carpeta para un camino que acaba en `/` y un 301 a él sin ella, y si no un 404 JSON. Los ficheros que empiezan por punto nunca se sirven, salvo en un `.well-known/` en la raíz de la carpeta. |
| `base.site` | Dónde responde: su host, su camino de app y su camino de API (mira [Sitios](#sitios)). Si no se le da, `/<contexto>` y `/<contexto>/api` en cualquier host. Dos cosas en el mismo camino de un host lanzan un error, APIs, apps o ficheros, de un contexto o de dos: un camino bajo otro está bien, y responde el más largo. Un host dado a un contexto responde antes que los subdominios de su padre que tenga otro, `*.<host>`: `admin.x.com` antes que los de `x.com`. |

`RunContextsOptions`:

| Opción | Tipo | Por defecto | Qué hace |
|---|---|---|---|
| `serve` | `Omit<ServeOptions, 'routers'>` | ninguno | Un servidor para los routers de todos los contextos. |
| `signals` | `boolean` | `true` | Con `SIGINT` o `SIGTERM`, para y termina el proceso (código 1 si algún paso falló). |
| `stopTimeoutMs` | `number` | `8000` | Tiempo que tienen el servidor y los workers para acabar antes de forzarlos. |
| `platformWithoutContexts` | `Platform` | ninguna | La plataforma a usar mientras no hay contextos. Si los hay, tiene que ser la suya. |

`RunningContexts`:

| Miembro | Tipo | Qué es |
|---|---|---|
| `server` | `Bun.Server` | El servidor compartido, si se dio `serve`. |
| `context` | `(name: string) => ContextToRun` | Uno de sus contextos, por su nombre. Lanza un error si no está. |
| `stop` | `() => Promise<void>` | Para el servidor, luego los workers, y cierra los contextos (el último primero). Lanza un `AggregateError` si falló algún paso; los demás se ejecutan igual. |

### Sitios

Dónde responde un contexto. Cada contexto le da el suyo a `ContextBase.open`, en el `open` de su `<contexto>.context.ts`:

```ts title="src/contexts/tasks/tasks.context.ts"
const site = siteOf('tasks')
const base = await ContextBase.open({ name: 'tasks', platform, place, site, /* ... */ })
```

```ts
type Site = {
  host?: string
  subdomains?: boolean
  app: string
  api: string
}
```

| Campo | Qué es |
|---|---|
| `host` | Su host propio, en minúsculas. Sin él, responde en cualquier host. |
| `subdomains` | Responde también en cada subdominio de su host. |
| `app` | El camino de su app, `''` para la raíz. |
| `api` | El camino de su API, el prefijo de su router. |

Sin `site`, la base de un contexto toma `{ app: '/<contexto>', api: '/<contexto>/api' }`, en cualquier host.

`siteOf(context: string, given?: Partial<Site>): Site` toma lo que diga `given`, luego `<CONTEXTO>_HOST`, `<CONTEXTO>_APP` y `<CONTEXTO>_API` del `.env` (el nombre en mayúsculas, `-` como `_`), y si no `/<contexto>` y `/<contexto>/api`. En un host propio, su app está en la raíz salvo que diga otra cosa. Un camino es `/` o segmentos sencillos, como los de apps y ficheros (mira [Frontends](#frontends)), o lanza un error que nombra su variable; `'/'` es `''`. `runContexts` comprueba igual un sitio dado a mano. Para moverlos: `siteOf('tasks', { app: '/', api: '/api' })`.

### Opciones de serve

`ServeOptions`, que usan `runContexts` y `serve(options): Bun.Server`:

| Opción | Tipo | Por defecto | Qué hace |
|---|---|---|---|
| `port` | `number` | — (obligatoria) | Puerto en el que escucha. `0` elige uno libre. |
| `routers` | `HttpRouter[]` | `[]` | Routers a servir. `runContexts` lo rellena. |
| `routes` | `Bun.Serve.Routes` | ninguna | Rutas de Bun adicionales. |
| `frontend` | `string \| FrontendMount[]` | ninguno | Una carpeta compilada o la dirección de un servidor de desarrollo, o varios frontends por camino. |
| `proxy` | `Record<string, string>` | ninguno | Camino → URL a la que reenviar (por ejemplo, un servidor de desarrollo). |
| `development` | `boolean` | `false` | Modo desarrollo de Bun (errores detallados). |
| `health` | `boolean` | encendido en `runContexts`, apagado en `serve` | Sirve `GET /health-check` para todo el backend, y `GET /<contexto>/health-check` para cada contexto. Público. Responde `{"status":"ok"}`, o 503 `{"status":"stopping"}` mientras se para. |
| `drainMs` | `number` | `0` | Al parar, sigue respondiendo este tiempo antes (health ya dice `stopping`). |
| `trustProxy` | `number` | `0` | Cuántos proxies delante son de confianza para `X-Forwarded-For` y `X-Forwarded-Host`. |
| `securityHeaders` | `Record<string, string \| null> \| false` | `SECURITY_HEADERS` | Cabeceras añadidas a cada respuesta que no las tenga. `null` quita una; `false` las quita todas. |
| `hsts` | `boolean \| { maxAgeSeconds?, includeSubDomains?, preload? }` | desactivado | Añade `Strict-Transport-Security`. `true` = un año. |
| `csp` | `Record<string, string[] \| null> \| false` | `CONTENT_SECURITY_POLICY` | Content-Security-Policy de los frontends de carpeta compilada. |
| `maxBodyBytes` | `number` | `1048576` | Cuerpo más grande que acepta el servidor; sube al de la ruta que más acepte. |
| `idleTimeoutSeconds` | `number` | el de Bun | Cierra las conexiones inactivas pasado este tiempo. |

:::tip
Detrás de un proxy o balanceador, pon en `trustProxy` cuántos proxies hay delante. Con `0`, `clientIp` es la dirección del proxy y todos los clientes comparten los mismos límites por IP.
:::

Cabeceras de seguridad por defecto (`SECURITY_HEADERS`):

| Cabecera | Valor |
|---|---|
| `x-content-type-options` | `nosniff` |
| `referrer-policy` | `strict-origin-when-cross-origin` |
| `x-frame-options` | `DENY` |

### Frontends

```ts
type FrontendMount = {
  path: string
  app: string
}
```

Cada app de un contexto (mira [runContexts](#runcontexts)) se sirve como un `FrontendMount` en su camino bajo el camino de app de su sitio; el `frontend` de `serve` monta otros, en los hosts que no tiene ningún contexto.

| `app` | Se sirve como |
|---|---|
| `http://…` o `https://…` (un servidor de desarrollo) | Cada petición bajo `path` se le reenvía, con `X-Forwarded-Host`, `-Proto` y `-For`. Los WebSockets no se reenvían. |
| cualquier otro `string` (una carpeta compilada) | Los ficheros de la carpeta. Un camino sin fichero recibe `index.html`. Los ficheros que empiezan por punto nunca se sirven. Sin `index.html` → 503. El texto va comprimido con gzip si el navegador lo acepta. Cada fichero va con `Cache-Control: no-cache` y un `ETag`; un `If-None-Match` que coincide recibe `304`. |

Los caminos empiezan por `/`; dos frontends en el mismo camino lanzan un error, y responde el camino más largo que contiene la petición. Las rutas de los routers ganan a los frontends, y un camino bajo el prefijo de un router que no coge ninguna ruta da 404. Mira [Servir una app](/es/guides/app/).

Las apps y los ficheros de un contexto entran en la misma regla del camino más largo junto a los prefijos de sus routers. Sus caminos son `/` o segmentos de letras, dígitos y `- _ ~ . @ + ( ) ! $ & ' , ; =`, nunca `.` ni `..`, ni nada que haya que codificar, `:` o `*`, o `runContexts` lanza un error. Una app o unos ficheros en un camino propio responden a su camino pelado con un 301 a él con su `/`, y a un método que no sea `GET` ni `HEAD` bajo él con un 404 JSON, en cualquier host.

Las páginas HTML de una carpeta compilada llevan `x-frame-options: DENY` y una Content-Security-Policy. Esta es la de por defecto (`CONTENT_SECURITY_POLICY`); `csp` añade o reemplaza directivas (`null` quita una), y los hashes de los scripts en línea se añaden a `script-src`:

| Directiva | Orígenes |
|---|---|
| `default-src` | `'self'` |
| `script-src` | `'self'` |
| `style-src` | `'self' 'unsafe-inline'` |
| `img-src` | `'self' data: blob:` |
| `font-src` | `'self' data:` |
| `connect-src` | `'self'` |
| `object-src` | `'none'` |
| `base-uri` | `'self'` |
| `frame-ancestors` | `'none'` |

`csp: false` envía solo `frame-ancestors 'none'`.

## Otros exports

| Export | Firma | Qué hace |
|---|---|---|
| `serve` | `(options: ServeOptions) => Bun.Server` | Un servidor, sin contextos. |
| `serveFrontend` | `(folder: string, csp?, base?, { development?, fallback? }) => (request: Request) => Promise<Response>` | Sirve una carpeta compilada, como en [Frontends](#frontends). Con `fallback: false`, una carpeta de ficheros tal cual: una carpeta pedida sin su `/` recibe un 301 a él, `.well-known/` se sirve, y un camino sin fichero responde `null`. |
| `proxyTo` | `(target: string) => (request, server) => Promise<Response>` | Reenvía una petición a `target`, añadiendo `X-Forwarded-Host`, `-Proto` y `-For`. |
| `withHeadersSet` | `(response, headers: Record<string, string \| null>) => Response` | Una copia de la respuesta con esas cabeceras (`null` borra). |
| `MAX_BODY_BYTES` | `1048576` | El límite de cuerpo por defecto. |
| `SECURITY_HEADERS`, `CONTENT_SECURITY_POLICY` | constantes | Los valores por defecto de [Opciones de serve](#opciones-de-serve) y [Frontends](#frontends). |
| `KeptAnswer` | tipo | Una fila de `newt_idempotency_key`. |

El paquete exporta también los tipos de cada sección: `Api`, `Endpoint`, `EndpointSpec`, `EndpointInput`, `EndpointGroup`, `EndpointGroupStep`, `EndpointVerbs`, `EndpointTypes`, `Cors`, `Idempotency`, `HttpRateLimit`, `HttpRouterOptions`, `RouteOptions`, `HttpRequest`, `HttpRoute`, `HttpMethod`, `ParamsOf`, `Middleware`, `RouteGuard`, `GroupOptions`, `ErrorBody`, `ErrorHandler`, `Authenticator`, `SessionCookieOptions`, `Hsts`, `SecurityHeaders`, `ContentSecurityPolicy`, `FrontendMount`, `ServeOptions`, `RunContextsOptions`, `ContextToRun`, `RunningContexts`, `Site`, `Unchecked`.
