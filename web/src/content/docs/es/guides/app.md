---
title: Servir una app
description: Sirve la app web de un contexto, hecha con cualquier herramienta, desde el mismo backend y origen que su API.
sidebar:
  order: 5
---

newt es un backend: no escribe ninguna app de frontend. Si tus pantallas son sobre todo datos y formularios, las [páginas que pinta el backend](/es/guides/pages/) no necesitan ninguna app. Las pantallas de un contexto son una app o páginas que pinta su backend (`newt add page`), y el camino de app de su sitio sirve una de ellas: un contexto con una app ahí no tiene páginas, y `newt add page` lo rechaza. Una app en un camino propio, como `/spa`, convive con sus páginas. La app de un contexto la haces con lo que quieras, Vite, Bun o cualquier otra cosa, y newt la sirve junto a la API del contexto, en el mismo origen. Para una app de React, newt ofrece aquello con lo que piensa, `@newt-js/client` y `@newt-js/react`, y las reglas de lint que la mantienen en forma: mira [Hazla con los paquetes de newt](#hazla-con-los-paquetes-de-newt). Los componentes los eliges tú.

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

- Una carpeta se sirve tal cual. Construye la app para su camino, como `vite build --base=/tasks/`, o sus ficheros darán 404.
- Una dirección `http://` o `https://` es un servidor de desarrollo: newt le reenvía cada petición bajo el camino de la app.

La carpeta no puede ser una que contenga el backend, porque se serviría todo lo que hay en ella, `.env` incluido.

Una app en un camino propio, `{ path: '/spa', app }`, responde en `/tasks/spa/`, y sus páginas lo saben; `/tasks/spa` sin su `/` recibe un 301 a él, así funcionan los enlaces relativos de su página. Un camino es `/` o segmentos de letras, dígitos y `- _ ~ . @ + ( ) ! $ & ' , ; =`, nunca `.` ni `..`, ni nada que haya que codificar, `:` o `*`: cualquier otra cosa lanza un error al arrancar. Bajo una app o unos ficheros, un método que no sea `GET` ni `HEAD` da 404. Una ruta de las páginas sigue respondiendo primero: unas páginas en la raíz con `/:slug` se quedan con `/tasks/spa` mismo, nunca con lo que hay debajo. Dos cosas en un mismo camino de un mismo host, apps, ficheros, páginas o APIs, de un contexto o de dos, lanzan un error antes de arrancar nada; una bajo otra está bien, porque responde primero el camino más largo.

### Ficheros tal cual

Los ficheros sin una app alrededor, como un sitio de documentación ya construido, van en `files`, cada uno también en su camino:

```ts
files: [{ path: '/docs', folder: join(import.meta.dir, '../../../docs/dist') }],
```

Un fichero que existe se sirve tal cual, con las mismas cabeceras que los de una app; un camino que acaba en `/` recibe el `index.html` de su carpeta, y una carpeta pedida sin su `/` un 301 a él. Los ficheros que empiezan por punto nunca se sirven, salvo los de un `.well-known/` en la raíz de la carpeta. Todo lo demás da 404, nunca una página. Unos ficheros en el camino de app del sitio tampoco dejan sitio para páginas.

## Cómo se sirve

La app responde en el camino de app de su sitio, `/tasks` por defecto, y la API en `/tasks/api`. Mira [Desplegar](/es/guides/deploy/) para dar a un contexto un host propio.

- Los ficheros que existen se sirven tal cual. Cualquier otro camino bajo `/tasks`, como `/tasks/board/12`, recibe `index.html`, así que tu app puede tener sus propias rutas de cliente.
- Mientras la carpeta no tenga `index.html`, `/tasks` responde 503. Los ficheros que empiezan por punto nunca se sirven.
- `/tasks/api/…` sigue siendo la API del contexto, y `/tasks/health-check` su salud: un camino ahí que no coge ninguna ruta da 404, nunca la página.
- Cada fichero se envía con `Cache-Control: no-cache` y un `ETag`: el navegador pregunta cada vez y recibe un `304` mientras el fichero no cambie.
- Las páginas HTML de una carpeta compilada llevan una Content-Security-Policy y `X-Frame-Options: DENY`. Cambia la política con la opción `csp` del servidor: mira [Frontends](/es/reference/http/#frontends).
- Sus páginas HTML, de una carpeta o de un servidor de desarrollo, dicen dónde está la app y dónde está su API, en `<meta name="newt:app">` y `<meta name="newt:api">`. Léelas en la app en vez de escribir los caminos a mano.

## Mientras desarrollas

Arranca el servidor de desarrollo de tu app y da su dirección como app:

```sh
TASKS_DEV_SERVER=http://localhost:5173 bun run dev
```

La página se sigue abriendo en el backend, http://localhost:3000/tasks, así que la app y la API comparten origen. Arranca el servidor de desarrollo con la misma base, como `vite --base=/tasks/`.

:::tip
Una app construida en una carpeta también se recarga: con `development` activado en el servidor, sus páginas esperan una nueva construcción y se recargan cuando cambia su `index.html`. Vuelve a construirla en cada cambio, como `bun build ./app/index.html --outdir dist --watch`.
:::

:::note
La recarga en caliente habla con el servidor de desarrollo por un WebSocket, que newt no reenvía. Apúntala al propio servidor de desarrollo, como `server.hmr.clientPort: 5173` en Vite.
:::

## Llama a la API

La página y la API comparten origen, así que llama a la API por su camino:

```ts
const api = document.querySelector('meta[name="newt:api"]')?.getAttribute('content') ?? '/tasks/api'
const page = await fetch(`${api}/tasks`).then(response => response.json())
```

- El navegador envía las cookies del backend con estas peticiones, así que una cookie de sesión las autentica. Mira [autenticación](/es/guides/authentication/).
- Un `POST`, `PUT`, `PATCH` o `DELETE` desde la página pasa la comprobación de origen cruzado, porque viene del propio origen del backend.
- Importa los tipos de los contratos del contexto con `import type`, para que la app nunca copie un DTO a mano ni importe código del servidor.

:::tip
Lee el `code` de una respuesta de error, como `task.not_found`, para decidir qué muestra la página. Mira [errores](/es/concepts/errors/).
:::

## Hazla con los paquetes de newt

Para una app de React, newt no trae componentes, pero trae el resto: instala `@newt-js/client`, `@newt-js/react` y `react-router` junto a los componentes que elijas (shadcn, Reshaped o cualquier otro). Para una app de Angular, newt trae sus componentes: mira [Componentes de Angular](/es/guides/ui/).

- `@newt-js/client`, sin framework de UI: el estado de un servicio en signals (`Store`), servicios construidos con `inject`, clientes de la API que extienden `Requester` (JSON, query params, un `ApiError` con los fallos de cada campo), `ListStore` para listas paginadas por cursor, `FormStore` para formularios validados con cualquier Standard Schema, el `EventBus` y `siteOfPage()`, que lee las etiquetas meta `newt:app` y `newt:api`.
- `@newt-js/react`: `useValue` lee un signal y repinta solo cuando cambia; `Provide` y `useService` dan a cada parte de la pantalla sus propios servicios; `Router`, `useQueryParam` y `Guard` guardan en la dirección lo que mira la persona; `useFormField` ata un control a su campo.

```ts title="src/contexts/tasks/app/features/tasks/tasks.api.ts"
export class TasksApi extends Requester {

  protected readonly path = '/tasks'

  list(params: { status?: string | undefined, cursor?: string | undefined }) {
    return this.get<Page<TaskDTO>>('', params)
  }

}
```

Con `contexts`, [el lint de newt](/es/reference/lint/#la-app-de-un-contexto) revisa cada app bajo `<context>/app/`: cada cosa en su sitio, solo tipos del servidor, signals leídos con `useValue`, piezas pequeñas y ningún estilo fuera de los `components/ui/` de la propia app. `newt init` escribe la guía que lo explica, `docs/newt/front.md`.
