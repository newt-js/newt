---
title: newt add route
description: Añade a un módulo una ruta HTTP que llama a uno de sus casos de uso.
sidebar:
  order: 6
---

`newt add route` añade una URL que ejecuta un caso de uso, como `POST /work/api/notes/:id/archive`. Escribe la ruta y sus tests.

## Uso

```sh
newt add route <context>/<module> <use-case> [options]
```

## Argumentos

| Argumento | Significa |
|---|---|
| `context/module` | Un módulo del backend, como `work/note` |
| `use-case` | Un caso de uso de ese módulo, como `archive` |

## Opciones

| Opción | Por defecto | Significa |
|---|---|---|
| `--method <method>` | `post` | `get`, `post`, `put`, `patch` o `delete` |
| `--path <path>` | mira la lista | La ruta bajo `/<contexto>/api` |
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

- La ruta por defecto es `/<plural>/:id/<caso-de-uso>`, como `/notes/:id/archive`.
- `--method` no distingue mayúsculas.

## Reglas de la ruta

- Empieza por `/` y solo tiene letras, dígitos y `/ : _ -`.
- No empieza por `/api/` ni por `/<contexto>/`: todas las rutas del contexto ya están bajo `/<contexto>/api`. Una ruta que empieza por el plural del propio módulo sí vale: `tasks/task` responde en `/tasks/api/tasks/:id/complete`.
- No es `/files` ni algo bajo ella: ahí se sirven los ficheros del contexto.
- Sin segmentos vacíos (ni `//` ni `/` al final), y cada `:param` una sola vez.
- Ninguna otra ruta del backend tiene el mismo método y la misma ruta.

## Qué escribe

```sh
newt add route work/note archive
```

```text
  updated  src/contexts/work/modules/note/note.routes.ts
  updated  src/contexts/work/modules/note/note.module.test.ts

Next steps:
  bun test src/contexts/work/modules/note
```

```ts title="src/contexts/work/modules/note/note.routes.ts"
  router.post('/notes/:id/archive', async request => {
    const id = NoteId.from(request.params.id)
    return Response.json(await notes.archive({ id }))
  })
```

Cómo llama la ruta al caso de uso:

| El caso de uso | La ruta |
|---|---|
| Recibe una entrada, la ruta tiene `:id` | Le pasa `{ id }` de la ruta |
| Recibe el id de la entidad tal cual (`get(id: string)`), la ruta tiene `:id` | Le pasa el id de la ruta |
| Recibe una entrada, sin `:id` | Le pasa el cuerpo de la petición |
| No recibe entrada | Lo llama sin nada |
| No devuelve nada | Responde `204` sin cuerpo |

Los tests llaman a la ruta con sesión iniciada, y comprueban que responde 401 a quien no la tiene. Ejecutar el comando otra vez para la misma ruta no cambia nada.

## Bajo la ruta de otro módulo

Cuando las entidades del módulo viven bajo las de otro, como las notas bajo un workspace, da un `--path` que empiece por la ruta y el parámetro de ese módulo:

```sh
newt add deps work/note workspace
newt add route work/note archive --path /workspaces/:workspaceId/notes/:id/archive
```

```text
  updated  src/contexts/work/modules/note/note.routes.ts

Warnings:
  POST /workspaces/:workspaceId/notes/:id/archive is under workspace, so newt wrote no test for it: write one in note.module.test.ts

Next steps:
  bun test src/contexts/work/modules/note
```

```ts title="src/contexts/work/modules/note/note.routes.ts"
  deps.workspace.routes.one.post('/notes/:id/archive', async request => {
    const id = NoteId.from(request.params.id)
    return Response.json(await notes.archive({ id }))
  })
```

- newt ve que la ruta está bajo `workspace` porque su primer segmento es el plural de otro módulo, seguido de un parámetro.
- La ruta cuelga de `deps.workspace.routes.one`, el grupo `/workspaces/:workspaceId` que devuelven las rutas del workspace, con el resto de la ruta. Ahí `request.params.workspaceId` tiene tipo.
- Las rutas que escribió `newt add module` siguen en `router`: muévelas al grupo a mano si van bajo él, y deja `router` en la cabecera de la función de rutas, donde la encuentran los comandos de newt.
- El módulo tiene que usar antes al otro: se lo da [`newt add deps`](/es/reference/cli/add-deps/).
- `:workspaceId` es del grupo, así que newt no avisa de que el caso de uso no lo recibe.

## Avisos

- Una ruta que pasa el cuerpo no recibe test: newt no sabe qué cuerpo enviar. Escribe uno en `<módulo>.module.test.ts`.
- Una ruta bajo la ruta de otro módulo tampoco recibe test. Escribe uno en `<módulo>.module.test.ts`.
- Se avisa de cada `:param` que no llega al caso de uso: léelo en `<módulo>.routes.ts` como `request.params.<param>`.

## Siguientes pasos

- `bun test src/contexts/<contexto>/modules/<módulo>`

## Errores

- **Faltan argumentos**: `newt add route takes the module and the use case it calls`.
- **Un caso de uso que el módulo no tiene**: se rechaza; añádelo con [`newt add use-case`](/es/reference/cli/add-use-case/).
- **Un caso de uso con más de una entrada**: se rechaza; escribe su ruta a mano.
- **Un `get` o `delete` para un caso de uso con entrada, sin `:id`**: se rechaza; añade `:id` o usa `post`, `put` o `patch`.
- **Un método o una ruta no válidos**: se rechaza, diciendo qué regla.
- **Un método y una ruta ya ocupados**: se rechaza, con el fichero que los tiene.
- **Una ruta bajo un módulo que no usa**: `'/workspaces/:workspaceId/notes/:id/archive' is under workspace, and note does not use it: let it with newt add deps work/note workspace, and newt hangs the route from its group`.
- **La propia ruta del otro módulo**: `'/workspaces/:workspaceId' is workspace's own path: give the route a path under it, as /workspaces/:workspaceId/notes`.

Mira [HTTP y rutas](/es/concepts/http/) y [API HTTP](/es/reference/http/).
