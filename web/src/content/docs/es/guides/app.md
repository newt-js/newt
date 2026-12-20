---
title: Servir una app
description: Sirve la app de Angular de un contexto desde el mismo backend y origen que su API.
sidebar:
  order: 5
---

newt es un backend: no escribe ninguna app de frontend. Las pantallas de un contexto son una app de Angular que construyes aparte, y newt la sirve junto a la API del contexto, en el mismo origen. newt trae sus componentes, `@newt-js/ui`, y lo que habla con el backend, `@newt-js/angular`: mira [Hazla con los paquetes de newt](#hazla-con-los-paquetes-de-newt).

La app es o la carpeta donde se construyó o, mientras desarrollas, la dirección de su servidor de desarrollo.

## Dásela al contexto

El contexto le da sus apps a su base, en `apps` en `ContextBase.open`, junto a su sitio: cada una en un `path` bajo el camino de app de su sitio, `/` para ese mismo camino. `runContexts` las lee de ahí, `base.apps`, y las sirve:

```ts title="src/contexts/tasks/tasks.context.ts"
import { join } from 'node:path'

  static async open(
    platform: Platform,
    place: DataPlace,
  ): Promise<Tasks_Context> {
    const site = siteOf('tasks')
    const base = await ContextBase.open({
      name: 'tasks',
      platform,
      place,
      site,
      apps: [{ path: '/', app: Bun.env.TASKS_DEV_SERVER ?? join(import.meta.dir, '../../../web/dist') }],
      database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
      storage: localFiles(),
    })
    // …
    return context
  }
```

- Una carpeta se sirve tal cual. Construye la app para su camino, con `"baseHref": "/tasks/"` en `angular.json` o `ng build --base-href /tasks/`, o sus ficheros darán 404.
- Una dirección `http://` o `https://` es un servidor de desarrollo: newt le reenvía cada petición bajo el camino de la app.

La carpeta no puede ser una que contenga el backend, porque se serviría todo lo que hay en ella, `.env` incluido.

Una app en un camino propio, `{ path: '/spa', app }`, responde en `/tasks/spa/`, y sus páginas lo saben; `/tasks/spa` sin su `/` recibe un 301 a él, así funcionan los enlaces relativos de su página. Un camino es `/` o segmentos de letras, dígitos y `- _ ~ . @ + ( ) ! $ & ' , ; =`, nunca `.` ni `..`, ni nada que haya que codificar, `:` o `*`: cualquier otra cosa lanza un error al arrancar. Bajo una app o unos ficheros, un método que no sea `GET` ni `HEAD` da 404. Dos cosas en un mismo camino de un mismo host, apps, ficheros o APIs, de un contexto o de dos, lanzan un error antes de arrancar nada; una bajo otra está bien, porque responde primero el camino más largo.

### Ficheros tal cual

Los ficheros sin una app alrededor, como un sitio de documentación ya construido, van en `files`, cada uno también en su camino:

```ts
files: [{ path: '/docs', folder: join(import.meta.dir, '../../../docs/dist') }],
```

Un fichero que existe se sirve tal cual, con las mismas cabeceras que los de una app; un camino que acaba en `/` recibe el `index.html` de su carpeta, y una carpeta pedida sin su `/` un 301 a él. Los ficheros que empiezan por punto nunca se sirven, salvo los de un `.well-known/` en la raíz de la carpeta. Todo lo demás da 404, nunca una página.

## Cómo se sirve

La app responde en el camino de app de su sitio, `/tasks` por defecto, y la API en `/tasks/api`. Mira [Desplegar](/es/guides/deploy/) para dar a un contexto un host propio.

- Los ficheros que existen se sirven tal cual. Cualquier otro camino bajo `/tasks`, como `/tasks/board/12`, recibe `index.html`, así que tu app puede tener sus propias rutas de cliente.
- Mientras la carpeta no tenga `index.html`, `/tasks` responde 503. Los ficheros que empiezan por punto nunca se sirven.
- `/tasks/api/…` sigue siendo la API del contexto, y `/tasks/health-check` su salud: un camino ahí que no coge ningún endpoint da 404, nunca la página.
- Cada fichero se envía con `Cache-Control: no-cache` y un `ETag`: el navegador pregunta cada vez y recibe un `304` mientras el fichero no cambie.
- Las páginas HTML de una carpeta compilada llevan una Content-Security-Policy y `X-Frame-Options: DENY`. Cambia la política con la opción `csp` del servidor: mira [Frontends](/es/reference/http/#frontends).
- Sus páginas HTML, de una carpeta o de un servidor de desarrollo, dicen dónde está la app y dónde está su API, en `<meta name="newt:app">` y `<meta name="newt:api">`. Léelas en la app en vez de escribir los caminos a mano.

## Mientras desarrollas

Arranca el servidor de desarrollo de tu app y da su dirección como app:

```sh
TASKS_DEV_SERVER=http://localhost:4200 bun run dev
```

La página se sigue abriendo en el backend, http://localhost:3000/tasks, así que la app y la API comparten origen. Arranca el servidor de desarrollo con la misma base, como `ng serve --serve-path /tasks/`.

:::tip
Una app construida en una carpeta también se recarga: con `development` activado en el servidor, sus páginas esperan una nueva construcción y se recargan cuando cambia su `index.html`. Vuelve a construirla en cada cambio, como `ng build --watch`.
:::

:::note
La recarga en caliente habla con el servidor de desarrollo por un WebSocket, que newt no reenvía. Apágala, `"hmr": false, "liveReload": false` en las opciones de `ng serve`, y recarga tú la página.
:::

## Llama a la API

La página y la API comparten origen, así que llama a la API por su camino:

```ts
const api = document.querySelector('meta[name="newt:api"]')?.getAttribute('content') ?? '/tasks/api'
const page = await fetch(`${api}/tasks`).then(response => response.json())
```

- El navegador envía las cookies del backend con estas peticiones, así que una cookie de sesión las autentica. Mira [autenticación](/es/guides/authentication/).
- Un `POST`, `PUT`, `PATCH` o `DELETE` desde la página pasa la comprobación de origen cruzado, porque viene del propio origen del backend.
- Mejor, llámala con `apiClient<TasksApi>` de `@newt-js/angular`, con tipos sacados de la API del contexto, `tasks.api.ts`: mira más abajo. La app importa ese tipo con `import type`, para que nunca copie un DTO a mano ni importe código del servidor.

:::tip
Lee el `code` de una respuesta de error, como `task.not_found`, para decidir qué muestra la página. Mira [errores](/es/concepts/errors/).
:::

## Hazla con los paquetes de newt

Una app de Angular toma dos paquetes de newt, instalados e importados, nunca copiados:

- [`@newt-js/ui`](/es/guides/ui/), sus componentes.
- [`@newt-js/angular`](/es/reference/angular/), cómo habla con su backend: `apiClient`, un cliente de la API de su contexto con tipos sacados del tipo de esa API (JSON, query params, un `ApiError` con los fallos de cada campo), `fieldErrors` para poner esos fallos en los campos de un formulario, la `Page` de una lista y `siteOfPage()`, que lee las etiquetas meta `newt:app` y `newt:api`.

```ts title="src/contexts/tasks/app/services/api/api.ts"
import { InjectionToken } from '@angular/core'
import type { ApiClient } from '@newt-js/angular'
import { apiClient }      from '@newt-js/angular'
import { siteOfPage }     from '@newt-js/angular'
// --------------------------------------------------------
import type { TasksApi }  from '../../../tasks.api'

export type TasksClient = ApiClient<TasksApi>

export const TASKS_API = new InjectionToken<TasksClient>('TASKS_API', {
  providedIn: 'root',
  factory: () => apiClient<TasksApi>(siteOfPage().api),
})
```

Un store lo inyecta y llama a la API por sus caminos: `api.tasks.get({ query: { size: 20 } })` es `GET /tasks?size=20`, `api.tasks(id)['complete-task'].post()` es `POST /tasks/:id/complete-task`. La query, el cuerpo y la respuesta llevan los tipos de cada endpoint. Un DTO se saca del cliente, nunca se copia: `Awaited<ReturnType<ReturnType<TasksClient['tasks']>['get']>>` es una tarea.

Ese tipo mete los ficheros del backend en la compilación de la app, así que el `tsconfig.json` de la app lleva `"types": ["bun"]`, `ESNext` en su `lib` y, con `importHelpers`, `"paths": { "tslib": ["./node_modules/tslib"] }`.

`newt init` escribe una guía corta de esto para los agentes, `docs/newt/front.md`. La CLI aún no hace ninguna app.
