---
title: "@newt-js/angular"
description: Lo que usa una app de Angular para hablar con su backend de newt.
sidebar:
  order: 2.8
---

`@newt-js/angular` es lo que usa una app de Angular para hablar con la API de su contexto. No tiene dependencias, y se publica construido, un módulo ES con su `.d.ts`, porque el builder de Angular nunca compila el TypeScript de otro paquete. Cómo se sirve una app está en [Servir una app](/es/guides/app/); sus componentes son [`@newt-js/ui`](/es/guides/ui/).

```sh
bun add @newt-js/angular
```

## apiClient

`apiClient<API>(baseUrl)` es un cliente de la API de un contexto, con tipos sacados del tipo que da su `<contexto>.api.ts` (mira [La API del contexto](/es/concepts/http/#la-api-del-contexto)). La app importa solo ese tipo, `import type`, nunca el código del servidor. Los segmentos del camino son propiedades, un parámetro es una llamada con su valor, y el método es la petición:

```ts
import type { TasksApi } from '../../../tasks.api'

const api = apiClient<TasksApi>(siteOfPage().api)
const page = await api.tasks.get({ query: { size: 20 } })       // GET /tasks?size=20
const task = await api.tasks(id).get()                         // GET /tasks/:id
await api.tasks.post({ body: { name: 'Write the docs' } })     // POST /tasks
```

- Cada petición recibe `{ query, body, headers }`: `query` y `body` como los toman los schemas de su endpoint, obligatorios cuando lo son, y su respuesta con el tipo de lo que da su handler.
- Un endpoint que responde un `Response` propio (una redirección) no está en el cliente.
- Una petición fallida es un [`ApiError`](#apierror), como las de `Requester`. `Requester.onUnauthorized` y `onForbidden` también oyen sus 401 y 403.
- `ApiClient<API>` es el tipo del cliente: dáselo a un `InjectionToken`, y saca de él los DTOs, `Awaited<ReturnType<ReturnType<ApiClient<TasksApi>['tasks']>['get']>>`.
- El tipo de la API mete los ficheros del backend en la compilación de la app: su `tsconfig.json` lleva `"types": ["bun"]`, `ESNext` en su `lib` y, con `importHelpers`, `"paths": { "tslib": ["./node_modules/tslib"] }`.

## Requester

Lo que extiende un cliente de la API escrito a mano, para una API sin tipo propio con que llamarla, como la de `@newt-js/auth`. Dice su `path` y un método por petición, con `this.get(path, params)`, `this.post(path, body, headers)`, `this.put`, `this.patch` y `this.delete`. Envía y lee JSON, deja fuera un query param que sea `undefined`, envía las cookies y convierte una respuesta fallida en un `ApiError`.

```ts
@Injectable({ providedIn: 'root' })
export class TaskRequests extends Requester {

  protected readonly path = '/tasks'

  list(params: { status?: string | undefined, cursor?: string | undefined }) {
    return this.get<Page<TaskDTO>>('', params)
  }

}
```

- `Requester.baseUrl`: donde empieza cada camino, `/api` si no se dice otra cosa. La app lo pone al arrancar, `Requester.baseUrl = siteOfPage().api`. Una subclase que da el suyo, `static override baseUrl = '/auth/api'`, llama a la API de otro contexto.
- `Requester.onUnauthorized`: se llama en cada 401, de un `Requester` o de un `apiClient`.
- `Requester.onForbidden`: se llama con el `ApiError` de cada 403, de un `Requester` o de un `apiClient`.

## ApiError

Una petición fallida: `status`, `message` y el `code` del backend, como `task.not_found`. El status `0` es que no hubo respuesta. Cuando la entrada no era válida (400, code `validation`), `issues` dice qué estaba mal en qué campo, cada uno `{ field, message }`, `field` su camino, como `address.city`.

## fieldErrors

`fieldErrors(error, shown)` dice por qué no se aceptó un formulario, por campo: cada fallo de un `ApiError` en el campo del formulario que lo muestra, según `shown` traduce los campos de la API a los del formulario (`{ 'redirectUris.0': 'redirectUri' }`). Un fallo en un campo que el formulario no muestra, o el mensaje del error cuando no hay fallos, va al formulario entero, `''`.

```ts
// La API lo rechazó con fallos en `name` y en `slug`, que el formulario no muestra.
const errors = fieldErrors(error, { name: 'name' })
// { name: 'Required', '': 'Taken' }
```

## siteOfPage

`siteOfPage()` es dónde está la app y dónde su API, `{ app, api }`, según lo dice el backend en la página, `<meta name="newt:app">` y `<meta name="newt:api">`. Sin ellas, la raíz `''` y `/api`.

## Page

`Page<DTO>` es una página de una lista tal como la responde el backend de newt: `items`, `nextCursor` mientras haya más y, a veces, `total`.
