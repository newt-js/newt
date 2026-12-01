---
title: Servir una app
description: Sirve la app web de un contexto, hecha con cualquier herramienta, desde el mismo backend y origen que su API.
sidebar:
  order: 5
---

newt es un backend: no escribe ningún frontend. La app de un contexto la haces con lo que quieras, Vite, Bun o cualquier otra cosa, y newt la sirve junto a la API del contexto, en el mismo origen.

La app es o la carpeta donde se construyó o, mientras desarrollas, la dirección de su servidor de desarrollo.

## Dásela a run

El contexto le da su app a run, junto a su router:

```ts title="src/contexts/tasks/tasks.context.ts"
import { join } from 'node:path'

  static async open(
    platform: Platform,
    place: DataPlace,
  ): Promise<ContextToRun & { context: Tasks_Context }> {
    // …
    const context = Tasks_Context.initialize(base, router)
    const app = Bun.env.TASKS_DEV_SERVER ?? join(import.meta.dir, '../../../web/dist')
    return { context, router, site, app }
  }
```

- Una carpeta se sirve tal cual. Construye la app para su camino, como `vite build --base=/tasks/`, o sus ficheros darán 404.
- Una dirección `http://` o `https://` es un servidor de desarrollo: newt le reenvía cada petición bajo el camino de la app.

La carpeta no puede ser una que contenga el backend, porque se serviría todo lo que hay en ella, `.env` incluido.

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
- Importa los tipos de los schemas del contexto con `import type`, para que la app nunca copie un DTO a mano ni importe código del servidor.

:::tip
Lee el `code` de una respuesta de error, como `task.not_found`, para decidir qué muestra la página. Mira [errores](/es/concepts/errors/).
:::
