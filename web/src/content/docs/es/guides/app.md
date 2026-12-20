---
title: Servir una app
description: Sirve la app de React de un contexto desde el mismo backend y origen que su API.
sidebar:
  order: 5
---

newt es un backend: no escribe ninguna app de frontend. Las pantallas de un contexto son una app de React que construyes aparte, con Bun, y newt la sirve junto a la API del contexto, en el mismo origen. newt trae sus componentes, `@newt-js/ui`, y lo que habla con el backend, `@newt-js/client`: mira [Hazla con los paquetes de newt](#hazla-con-los-paquetes-de-newt).

La app es la carpeta donde se construyó.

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
      apps: [{ path: '/', app: join(import.meta.dir, '../../../web/dist') }],
      database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
      storage: localFiles(),
    })
    // …
    return context
  }
```

- Una carpeta se sirve tal cual. Construye la app para su camino, `Bun.build({ entrypoints: ['index.html'], outdir, publicPath: '/tasks/' })`, y dale ese camino a su router como `basename`, o sus ficheros darán 404.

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
- Sus páginas HTML dicen dónde está la app y dónde está su API, en `<meta name="newt:app">` y `<meta name="newt:api">`. Léelas en la app en vez de escribir los caminos a mano.

## Mientras desarrollas

La app no necesita un servidor propio: vuelve a construirla en su carpeta en cada cambio, con una construcción que la vigile, y abre la página en el backend, http://localhost:3000/tasks, así la app y la API comparten origen.

:::tip
Con `development` activado en el servidor, las páginas de una app esperan una nueva construcción y se recargan cuando cambia su `index.html`, así que una construcción que vigila es todo lo que necesita la app para desarrollarse.
:::

## Llama a la API

La página y la API comparten origen, así que llama a la API por su camino:

```ts
const api = document.querySelector('meta[name="newt:api"]')?.getAttribute('content') ?? '/tasks/api'
const page = await fetch(`${api}/tasks`).then(response => response.json())
```

- El navegador envía las cookies del backend con estas peticiones, así que una cookie de sesión las autentica. Mira [autenticación](/es/guides/authentication/).
- Un `POST`, `PUT`, `PATCH` o `DELETE` desde la página pasa la comprobación de origen cruzado, porque viene del propio origen del backend.
- Mejor, llámala con `apiClient<TasksApi>` de `@newt-js/client`, con tipos sacados de la API del contexto, `tasks.api.ts`: mira más abajo. La app importa ese tipo con `import type`, para que nunca copie un DTO a mano ni importe código del servidor.

:::tip
Lee el `code` de una respuesta de error, como `task.not_found`, para decidir qué muestra la página. Mira [errores](/es/concepts/errors/).
:::

## Hazla con los paquetes de newt

Una app de React toma dos paquetes de newt, instalados e importados, nunca copiados:

- [`@newt-js/ui`](/es/guides/ui/), sus componentes.
- [`@newt-js/client`](/es/reference/client/), cómo habla con su backend: `apiClient`, un cliente de la API de su contexto con tipos sacados del tipo de esa API (JSON, query params, un `ApiError` con los fallos de cada campo), `fieldErrors` para poner esos fallos en los campos de un formulario, la `Page` de una lista y `siteOfPage()`, que lee las etiquetas meta `newt:app` y `newt:api`.

```ts title="src/contexts/tasks/app/services/api/api.ts"
import type { ApiClient } from '@newt-js/client'
import { apiClient }      from '@newt-js/client'
import { siteOfPage }     from '@newt-js/client'
// --------------------------------------------------------
import type { TasksApi }  from '../../../tasks.api'

export type TasksClient = ApiClient<TasksApi>

export const tasksApi: TasksClient = apiClient<TasksApi>(siteOfPage().api)
```

La app lo importa y llama a la API por sus caminos: `tasksApi.tasks.get({ query: { size: 20 } })` es `GET /tasks?size=20`, `tasksApi.tasks(id)['complete-task'].post()` es `POST /tasks/:id/complete-task`. La query, el cuerpo y la respuesta llevan los tipos de cada endpoint. Un DTO se saca del cliente, nunca se copia: `Awaited<ReturnType<ReturnType<TasksClient['tasks']>['get']>>` es una tarea.

Ese tipo mete los ficheros del backend en la compilación de la app, que el `tsconfig.json` del proyecto, con los tipos de Bun, ya comprueba.

`newt init` escribe una guía corta de esto para los agentes, `docs/newt/front.md`. La CLI aún no hace ninguna app.
