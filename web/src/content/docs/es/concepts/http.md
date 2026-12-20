---
title: HTTP y endpoints
description: Cómo llega una petición a un caso de uso, y qué comprueba newt por el camino.
sidebar:
  order: 13
---

Un endpoint responde a un método HTTP en un camino de URL, casi siempre llamando a un [caso de uso](/es/concepts/use-cases/). Los endpoints existen para que el mundo exterior llegue a tu app; los casos de uso no saben nada de HTTP. Los endpoints de un contexto son su API, y sus apps la llaman con tipos sacados de esa API.

Cada opción que aparece aquí está, con su tipo y su valor por defecto, en la [referencia de la API HTTP](/es/reference/http/).

## Un endpoint

Cada módulo guarda sus endpoints en `<módulo>.api.ts`. Este es el del módulo de tareas de un proyecto generado:

```ts title="src/contexts/tasks/modules/task/task.api.ts"
import { endpoint, group, PageQuery } from '@newt-js/core/http'
import { TaskCreateInput } from './task.contract'
import type { Task_Module } from './task.module'

export function taskApi(tasks: Task_Module) {
  return {
    endpoints: [
      endpoint.post('/tasks/:taskId/complete-task', {
        handler: ({ params }) => tasks.completeTask({ id: params.taskId }),
      }),
      endpoint.post('/tasks', {
        body: TaskCreateInput,
        status: 201,
        handler: ({ body }) => tasks.create(body),
      }),
      endpoint.get('/tasks', {
        query: PageQuery,
        handler: ({ query }) => tasks.paginate({}, query),
      }),
      endpoint.get('/tasks/:taskId', {
        handler: ({ params }) => tasks.get(params.taskId),
      }),
    ],
    collection: group('/tasks'),
    item: group('/tasks/:taskId'),
  }
}
```

El módulo la construye en su constructor, `this.api = taskApi(this)`, y la guarda en `readonly api`.

Un endpoint dice su método y su camino, los schemas de lo que recibe (`body`, `query`) y un handler. El handler recibe `{ params, query, body, request }`, ya parseados y con tipos, y devuelve lo que se responde como JSON: con `status`, 200 por defecto, o `204` si no devuelve nada. Un `Response` propio se responde tal cual: solo para lo que JSON no puede decir, una redirección o un cuerpo que no es JSON. Las cookies que pone (`setSessionCookie`) y `cache-control: no-store` las añade el router a cada respuesta. No captura errores: newt los convierte en respuestas JSON (mira [Errores](#errores)).

La función devuelve también los grupos del módulo: `collection`, en `/tasks`, e `item`, en `/tasks/:taskId`, son donde los módulos que usan `task` escriben sus endpoints. Mira [Recursos anidados](/es/concepts/services-and-deps/#recursos-anidados).

## La API del contexto

`<contexto>.api.ts` junta los endpoints de sus módulos. `newt add module` le añade cada módulo:

```ts title="src/contexts/tasks/tasks.api.ts"
import type { Task_Module } from './modules/task/task.module'

export function tasksApi({ task }: {
  task: Task_Module,
}) {
  return [...task.api.endpoints]
}

export type TasksApi = ReturnType<typeof tasksApi>
```

El contexto la monta en su constructor, justo después de `super(...)`: `base.router.mount(tasksApi(modules))`. Sus [apps](/es/guides/app/) la llaman solo por el tipo `TasksApi`, con `apiClient<TasksApi>` de [`@newt-js/angular`](/es/reference/angular/).

## El router

Cada contexto tiene un `HttpRouter`, `base.router`. Lo hace su `ContextBase` en el `site` que le da el contexto, y el contexto monta en él su API:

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

- **Prefijo.** El router de un contexto pone `/<contexto>/api` delante de cada camino: el endpoint `/tasks` responde en `/tasks/api/tasks`. Como cada contexto tiene su prefijo, dos contextos nunca cogen el mismo camino. Un endpoint nunca repite el nombre de su contexto, salvo que sea el plural de su módulo, como `/tasks` de `task` (lo comprueba la regla [`route-context`](/es/reference/lint/#newtroute-context)). El router de un contexto toma su prefijo de su sitio, `siteOf('<contexto>').api`, `/<contexto>/api` salvo que `.env` lo mueva; sin sitio, `/<contexto>/api` también: mira [Dónde responde un contexto](/es/guides/deploy/#dónde-responde-un-contexto).
- **Base de datos.** El router guarda las respuestas de las [claves de idempotencia](#claves-de-idempotencia) en la base de datos del contexto: el `ContextBase` del contexto le da su base de datos a su router al hacerlo.
- **Valores por defecto.** Cualquier [opción de ruta](#opciones-de-ruta) que le des a la base del contexto como `routes` se aplica a todos sus endpoints.

Métodos: `get`, `post`, `put`, `patch`, `delete`, en `endpoint` y en un grupo. El router tiene los mismos métodos, para registrar una ruta a mano (`router.get(camino, request => Response, opciones)`), como hacen el almacenamiento y la auth de newt. Registrar dos veces el mismo método y camino lanza un error.

## Rutas y parámetros

| Segmento | Encaja con | Ejemplo |
|---|---|---|
| `tasks` | ese texto exacto | `/tasks` |
| `:id` | un segmento cualquiera no vacío, en `params.id` | `/tasks/:id` |
| `*` | uno o más segmentos; solo al final | `/files/*` |

`params` tiene tipos sacados del camino: en `'/tasks/:id'` TypeScript sabe que `params.id` es un `string`. Los valores llegan ya decodificados. Un endpoint escrito en un grupo recibe también los parámetros de su grupo.

Si encajan varias rutas, gana la más concreta: el texto gana a `:param`, y `:param` gana a `*`.

newt responde también esto por ti:

- `HEAD` en una ruta con `GET` ejecuta el `GET` y quita el cuerpo.
- `OPTIONS` en un camino cuyo endpoint tiene [CORS](#cors) responde a la petición previa (*preflight*) con `204`.
- Otro método en una ruta conocida responde `405` con la cabecera `Allow`.
- Una ruta desconocida bajo el prefijo responde `404` con el código `route_not_found`.

## Leer la petición

Un endpoint dice lo que recibe con schemas de zod, y newt los parsea antes de ejecutar su handler:

```ts
endpoint.get('/tasks', {
  query: PageQuery.extend({ q: z.string().optional() }),
  handler: ({ query: { q, ...page } }) => tasks.search(q, page),
})
endpoint.patch('/tasks/:id', {
  body: TaskRenameInput.omit({ id: true }),
  handler: ({ params, body }) => tasks.rename({ id: params.id, ...body }),
})
```

| El handler recibe | Qué es |
|---|---|
| `body` | El cuerpo JSON, parseado con el schema `body`. Dale el schema de entrada del caso de uso. |
| `query` | La query string, parseada con el schema `query`. |
| `params` | Los parámetros del camino. |
| `request` | La petición misma, para sus cookies y cabeceras. |

Una clave repetida en la query se queda con su último valor, y un campo numérico lleva `z.coerce.number()`, porque una query es texto.

Una entrada que no encaja con su schema responde `400` con el código `validation` y sus problemas (*issues*), antes de ejecutar el handler. Sin schema, `body` y `query` son `undefined`.

Dos ayudas leen la petición misma:

| Ayuda | Da |
|---|---|
| `pageRequestFrom(request)` | Una petición de página desde `?size=` y `?cursor=`: `size` vale 20 por defecto, y siempre entre 1 y 100. `PageQuery` es el schema de esos dos, para que lo extienda el `query` de una lista, y los parsea en la misma petición de página. |
| `request.cookies` | Las cookies, como un `Bun.CookieMap`. Las que pongas con `set` salen con la respuesta. |

El cuerpo se comprueba antes de que tu código lo vea:

- Un cuerpo JSON quiere `content-type: application/json` (o `application/*+json`). Cualquier otro responde `415`.
- Un cuerpo que no es JSON válido, o un formulario que no se puede leer, responde `400` con el código `malformed_body`.
- Un cuerpo por encima del límite del endpoint responde `413` con el código `payload_too_large`. El límite es 1 MiB por defecto; súbelo con `maxBodyBytes`.

```ts
router.put('/files/*', request => storage.handler(request), {
  public: true,
  maxBodyBytes: 100 * 1024 * 1024,
})
```

:::tip
Parsea el cuerpo con el schema de entrada del propio caso de uso, y así el endpoint y todo el que llame pasan por las mismas comprobaciones. Nunca leas `request.json()` a mano: la regla [`route-body-unchecked`](/es/reference/lint/#newtroute-body-unchecked) lo rechaza.
:::

## Quién llama

Los endpoints son privados salvo que digas lo contrario. Antes de ejecutar un endpoint privado, el router pregunta a su autenticador quién llama:

```ts title="src/auth.ts"
import type { Authenticator } from '@newt-js/core/http'

export const authenticate: Authenticator = async () => null
```

- Si devuelve un actor (`{ userId }`), el endpoint se ejecuta como ese [actor](/es/concepts/actor-and-scope/), y también los casos de uso a los que llama.
- Si devuelve `null`, o el router no tiene autenticador, el endpoint responde `401` con el código `not_signed_in`.

El autenticador generado no reconoce a nadie, así que todo endpoint privado responde `401` hasta que lo escribas. Mira [Autenticación](/es/guides/authentication/) para cookies de sesión y tokens *bearer*.

Un endpoint al que puede llamar cualquiera lleva `public: true`:

```ts
endpoint.get('/tasks/:id/badge', {
  public: true,
  handler: ({ params }) => tasks.badge(params.id),
})
```

## Opciones de ruta

Un endpoint las lleva junto a `body`, `query`, `status` y `handler`. Dale las mismas opciones a un grupo, o a la base del contexto como `routes`, para que sean las de por defecto.

| Opción | Qué hace |
|---|---|
| `public` | Se salta el autenticador. |
| `maxBodyBytes` | Límite del cuerpo en bytes. 1 MiB por defecto. |
| `cors` | Deja que páginas de otros orígenes llamen al endpoint. Mira [CORS](#cors). |
| `crossOrigin` | `true` desactiva la [comprobación de origen](#comprobación-de-origen). |
| `rateLimit` | Uno o más [límites de peticiones](#límites-de-peticiones), o `false` para ninguno. |
| `idempotency` | `true` (o `{ ttlMs }`) guarda respuestas por [clave de idempotencia](#claves-de-idempotencia). Solo `POST`. |
| `onError` | Tu propio `(error, request) => Response` en vez de las [respuestas de error](#errores) por defecto. |

Las opciones de un endpoint mandan sobre las de su grupo y su router. Los límites de peticiones, en cambio, se suman (mira [Límites de peticiones](#límites-de-peticiones)).

## Grupos y middleware

Un grupo comparte un prefijo y opciones, y sus opciones pueden llevar un `middleware`. Sin opciones, el grupo solo pone su prefijo delante de sus endpoints. `group.group('/camino')` es un grupo dentro de él.

```ts
const reports = group('/reports', {
  middleware: async (request, next) => {
    const started = performance.now()
    const response = await next()
    console.log(request.method, request.url, performance.now() - started)
    return response
  },
})

reports.get('/overdue', { handler: () => tasks.find({}) })
```

`/overdue` responde en `/tasks/api/reports/overdue`. El router monta cada endpoint en su grupo. El middleware se ejecuta después de las comprobaciones de newt (sesión, límites, clave de idempotencia) y alrededor del endpoint: llama a `next()` para ejecutarlo, o devuelve tu propio `Response` para cortar.

## Guards

Un guard dice quién puede seguir en un camino y en lo que cuelga de él. Dáselo al router en el `initialize` del contexto, después de sus módulos:

```ts title="src/contexts/tasks/tasks.context.ts"
const project = Project_Module.initialize(base)
const projectMember = ProjectMember_Module.initialize(base, { project })
base.router.guard('/projects/:projectId', async request => {
  await projectMember.current(request.params.projectId)
})
```

`projectMember.current` busca al actor entre los miembros del proyecto y lanza `ProjectNotFound` (404) si no es uno de ellos.

- **Cubre** `/projects/:projectId` y todos los endpoints que cuelgan de él, los declare el módulo que los declare, antes o después del guard. `request.params` tiene los parámetros del camino del guard.
- **Rechaza lanzando un error**, que se responde como cualquier [error](#errores). Lo que devuelve no se lee, así que un guard que devuelve algo no compila.
- **Se ejecuta** después de la sesión y de los límites, y también en los endpoints públicos, sin actor.
- **No toca** un endpoint con un nombre propio en el sitio de un parámetro: `/projects/mine` no es un `:projectId`.
- **Lanza un error si no hay ningún endpoint en su camino ni debajo**, para que una errata nunca deje un camino abierto.

Si varios cubren un camino, se ejecutan en el orden en que se dieron.

### Cuándo usarlo

Cuando quién puede seguir lo sabe un módulo que el dueño del camino no puede usar. `projectMember` usa `project`, así que `project` no puede preguntarle quiénes son los miembros: sería un ciclo. Con un guard no hace falta: el contexto conoce los dos módulos.

| Quieres | Usa |
|---|---|
| saber quién llama | el [autenticador](/es/guides/authentication/) |
| cerrar todo lo que cuelga de un camino a quien no puede entrar | un guard |
| hacer algo alrededor de unos endpoints, como [fijar un scope](/es/concepts/actor-and-scope/#fijar-un-scope-por-petición) | el middleware de un grupo |
| comprobar una acción (solo un admin renombra un proyecto) | el caso de uso |

Un guard protege endpoints, no casos de uso: un worker u otro módulo llama a un caso de uso sin pasar por él.

## Por dónde pasa una petición

Este es el orden en que una petición pasa por las comprobaciones de newt antes de que se ejecute tu endpoint:

```mermaid
flowchart TD
  R[Petición] --> F{¿Ruta y método conocidos?}
  F -->|no| N[404 o 405]
  F -->|sí| B[Límite del cuerpo]
  B --> O["Comprobación de origen (no GET)"]
  O --> S["Sesión (endpoints privados)"]
  S --> L["Límites de peticiones, si hay"]
  L --> G["Guards de su camino, si hay"]
  G --> I["Clave de idempotencia (POST, si está activa)"]
  I --> M[Middleware del grupo]
  M --> P["Schemas de body y query"]
  P --> H[Tu handler]
```

Una comprobación que falla corta la petición ahí y responde con su error, como cuenta la sección "Errores". Así, quien no ha iniciado sesión recibe `401` antes de que ningún límite lo cuente.

## Errores

Cuando un handler lanza un error, newt responde JSON con un estado que sale del tipo (*kind*) del error: `400` para `validation`, `404` para `not_found`, `409` para `conflict`, y así. El cuerpo lleva el mensaje y el código del error, y sus parámetros si los tiene:

```json
{ "error": "Already done", "code": "task.already_done" }
```

Un error de zod responde `400` con el código `validation` y los `issues` de zod. Cualquier otro responde `500` con el código `internal`; el error real va al [log](/es/concepts/logs/), nunca al cliente. En [Errores](/es/concepts/errors/) tienes la tabla completa de tipos y estados, los errores propios de newt y cómo escribir los tuyos.

Además, toda respuesta del router lleva `cache-control: no-store` salvo que el endpoint ponga el suyo.

## Comprobación de origen

El navegador envía las cookies en cada petición a tu web, aunque salga de una página de otra web. Para que esa página no actúe en nombre de tu usuario, newt rechaza las peticiones `POST`, `PUT`, `PATCH` y `DELETE` que vienen de otro origen, con `403` y el código `cross_origin_refused`.

- Las peticiones desde tus propias páginas pasan.
- Las peticiones sin cabecera `Origin` (curl, otros servidores, apps móviles) pasan.
- Una petición de otro origen pasa solo si el [CORS](#cors) del endpoint permite ese origen **y** no lleva cookies.
- `crossOrigin: true` desactiva la comprobación en un endpoint.

Los endpoints `GET` nunca se comprueban.

:::caution
Un endpoint `GET` no debe cambiar nada. Usa `POST`, `PUT`, `PATCH` o `DELETE` para los cambios, así la comprobación de origen los protege.
:::

## CORS

Para que páginas de otros orígenes llamen a tu API, dale a las rutas del contexto (`routes`) o al endpoint la opción `cors`:

```ts title="src/contexts/tasks/tasks.context.ts"
const base = await ContextBase.open({
  // ...
  routes: { cors: { origin: ['https://newthub.app'] } },
})
```

| Campo | Significado | Por defecto |
|---|---|---|
| `origin` | `'*'` o una lista de orígenes permitidos | obligatorio |
| `headers` | cabeceras que la página puede enviar | ninguna |
| `expose` | cabeceras de respuesta que la página puede leer | ninguna |
| `maxAge` | segundos que el navegador guarda la respuesta previa | 86400 |

## Límites de peticiones

Un límite de peticiones (*rate limit*) pone un tope a cuántas peticiones hace quien llama en una ventana de tiempo. Defínelo en la base del contexto y dáselo a los endpoints:

```ts
const creating = base.rateLimits.define('task.create', {
  limit: 20,
  windowMs: 60_000,
})

endpoint.post('/tasks', {
  body: TaskCreateInput,
  status: 201,
  rateLimit: { limit: creating },
  handler: ({ body }) => tasks.create(body),
})
```

Un límite se llama `<módulo>.<nombre>` y recibe `limit` (peticiones) y `windowMs` (la ventana). `by` dice quién es "quien llama":

| `by` | Cuenta por |
|---|---|
| `'actor'` (por defecto) | usuario con sesión, o IP si no la tiene |
| `'ip'` | IP del cliente |
| `(request) => string \| null` | tu propia clave; `null` salta el límite en esa petición |

- Por encima del límite, el endpoint responde `429` con la cabecera `Retry-After`.
- Por debajo, la respuesta lleva `RateLimit-Limit` y `RateLimit-Remaining`.
- Los límites de un endpoint se suman a los de su grupo y su router; `rateLimit: false` los quita todos.

Un endpoint público que escribe (`POST`, `PUT`, `PATCH`, `DELETE`) tiene que tener un límite: la regla del lint `route-public-rate-limit` lo rechaza sin él. El módulo le pasa a su función de API la base del contexto, y el límite cuenta por IP. Una función de API recibe el módulo, luego sus deps y luego la base, `(tasks, deps, base)`, como los escribe `newt add deps`:

```ts
// task.module.ts: this.api = taskApi(this, base)
export function taskApi(tasks: Task_Module, { rateLimits }: ContextBase) {
  const shares = rateLimits.define('task.shares', { limit: 20, windowMs: 60_000 })
  return {
    endpoints: [
      endpoint.post('/shared-tasks', {
        public: true,
        rateLimit: { limit: shares, by: 'ip' },
        body: TaskShareInput,
        handler: ({ body }) => tasks.share(body),
      }),
    ],
    collection: group('/tasks'),
    item: group('/tasks/:taskId'),
  }
}
```

Los contadores viven en el clúster de la plataforma, así que todas las instancias los comparten cuando el clúster es compartido. Mira [Jobs y workers](/es/concepts/jobs-and-workers/) para los límites en general.

## Claves de idempotencia

Un móvil pierde la cobertura justo después de enviar "crear tarea". ¿Llegó? Si la app la reenvía, tienes dos tareas. Una clave de idempotencia lo arregla: el cliente envía la misma cabecera aleatoria `Idempotency-Key` en cada reintento, y newt ejecuta la petición una sola vez.

```ts
endpoint.post('/tasks', {
  body: TaskCreateInput,
  status: 201,
  idempotency: true,
  handler: ({ body }) => tasks.create(body),
})
```

- La primera respuesta se guarda en la base de datos del contexto (tabla `newt_idempotency_key`) durante un día; cámbialo con `{ ttlMs }`.
- Un reintento con la misma clave recibe la respuesta guardada, con la cabecera `Idempotent-Replayed: true`.
- La misma clave con otro cuerpo responde `422`, código `idempotency_key_reused`.
- Un reintento mientras la primera sigue en marcha responde `409`, código `idempotency_key_in_use`.
- Los errores y las respuestas `5xx` no se guardan: un reintento se ejecuta otra vez.
- Las respuestas de más de 1 MiB y los *event streams* no se guardan: un reintento responde `409`, código `idempotency_answer_not_kept`.

Reglas: solo `POST`, solo endpoints privados (las claves se guardan por usuario con sesión, así que newt lanza un error si el endpoint es público), y el router necesita la base de datos del contexto, que le da su `ContextBase`. Una petición sin la cabecera se ejecuta como siempre.

## Sesiones

Dos ayudas escriben una cookie de sesión en `request.cookies`, `httpOnly` y `sameSite: 'lax'`:

```ts
setSessionCookie(request, 'session', token, {
  secure: true,
  maxAgeSeconds: 60 * 60 * 24 * 30,
})
clearSessionCookie(request, 'session', { secure: true })
```

`path` vale `/` por defecto. Para tokens en una cabecera `Authorization: Bearer`, `bearerAuthenticator(verify)` monta un autenticador a partir de tu `verify(token)`. [Autenticación](/es/guides/authentication/) lo junta todo.

## Arrancar el servidor

`runContexts` abre un servidor de Bun para los routers de todos los contextos, arranca sus workers y lo para todo limpiamente con `SIGINT` o `SIGTERM`:

```ts title="src/index.ts"
return runContexts(contexts, {
  platformWithoutContexts: platform,
  serve: { port, development: DEVELOPMENT },
})
```

Las opciones de `serve` que más vas a tocar:

| Opción | Qué hace |
|---|---|
| `port` | El puerto. Obligatorio. |
| `health` | Encendido salvo con `false`: responde `GET /health-check` para todo el backend, y `GET /<contexto>/health-check` para cada contexto, con `{ "status": "ok" }`. No pide sesión. Mientras para, responde `503` con `{ "status": "stopping" }`. |
| `drainMs` | Al parar, sigue sirviendo este tiempo antes, para que el balanceador vea el `503` y deje de enviar tráfico. |
| `trustProxy` | Cuántos proxies hay delante. Con él, la IP y el host del cliente salen de `X-Forwarded-For` y `X-Forwarded-Host`. Ponlo detrás de un proxy, o los límites por IP y la comprobación de origen verán el proxy. |
| `maxBodyBytes` | Límite del cuerpo por defecto del servidor. |
| `securityHeaders` | Cabeceras que se añaden a toda respuesta. Por defecto `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `X-Frame-Options: DENY`. `false` las quita; un valor `null` quita una. |
| `hsts` | `true` añade `Strict-Transport-Security` durante un año. |
| `csp`, `proxy` | La Content-Security-Policy de las apps de los contextos, y los caminos que se reenvían a otro servidor. Las apps y los ficheros de un contexto se sirven en sus caminos bajo `/<contexto>`: mira [Servir una app](/es/guides/app/). |

:::danger
Pon en `trustProxy` solo el número de proxies que tienes de verdad. Con un número mayor, un cliente puede falsear su IP en `X-Forwarded-For` y saltarse los límites por IP.
:::

`runContexts` devuelve `{ server, context(name), stop() }`. La parada va en orden: el servidor termina sus peticiones, los workers terminan sus jobs y los contextos se cierran.

La lista completa de opciones de `serve` y `runContexts` está en la [referencia de la API HTTP](/es/reference/http/).

## Con el CLI

`newt add route` escribe un endpoint que llama a un caso de uso que ya existe, en `<módulo>.api.ts`, y un test para él:

```sh
newt add route tasks/task complete-task
```

Por defecto es un `POST` en `/<plural del módulo>/:<módulo>Id/<caso de uso>`, bajo el prefijo del contexto. Elige otro con `--method` y `--path`. Un `--path` bajo el de otro módulo, como `--path /projects/:projectId/tasks/:taskId/complete`, escribe el endpoint en el grupo de ese módulo, `deps.project.api.item`, una vez que el módulo lo usa (`newt add deps tasks/task project`). Mira [newt add route](/es/reference/cli/add-route/). Un camino bajo un módulo de otro contexto se escribe a mano: ese contexto publica el módulo (`newt publish`), y no hay ningún grupo suyo a mano.
