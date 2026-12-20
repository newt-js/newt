---
title: newt add route
description: Añade a un módulo un endpoint HTTP que llama a uno de sus casos de uso.
sidebar:
  order: 6
---

`newt add route` añade una URL que ejecuta un caso de uso, como `POST /work/api/notes/:noteId/archive`. Escribe el endpoint, en `<módulo>.api.ts`, y sus tests.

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

- La ruta por defecto es `/<plural>/:<módulo>Id/<caso-de-uso>`, como `/notes/:noteId/archive`.
- `--method` no distingue mayúsculas.

## Reglas del camino

- Empieza por `/` y solo tiene letras, dígitos y `/ : _ -`.
- No empieza por `/api/` ni por `/<contexto>/`: todos los endpoints del contexto ya están bajo `/<contexto>/api`. Un camino que empieza por el plural del propio módulo sí vale: `tasks/task` responde en `/tasks/api/tasks/:taskId/complete`.
- No es `/files` ni algo bajo ella: ahí se sirven los ficheros del contexto.
- Sin segmentos vacíos (ni `//` ni `/` al final), y cada `:param` una sola vez.
- Ningún otro endpoint del backend tiene el mismo método y el mismo camino.

## Qué escribe

```sh
newt add route work/note archive
```

```text
  updated  src/contexts/work/modules/note/note.api.ts
  updated  src/contexts/work/modules/note/note.module.test.ts

Next steps:
  bun test src/contexts/work/modules/note
```

```ts title="src/contexts/work/modules/note/note.api.ts"
    endpoints: [
      endpoint.post('/notes/:noteId/archive', {
        handler: ({ params }) => notes.archive({ id: params.noteId }),
      }),
```

Va el primero entre los `endpoints` del módulo, que la API del contexto ya monta.

Cómo llama el endpoint al caso de uso:

| El caso de uso | El endpoint |
|---|---|
| Recibe una entrada, el camino tiene `:<módulo>Id` | Le pasa `{ id: params.<módulo>Id }` |
| Recibe el id de la entidad tal cual (`get(id: string)`), el camino tiene `:<módulo>Id` | Le pasa `params.<módulo>Id` |
| Recibe una entrada, sin `:<módulo>Id` | Lleva `body: <UseCase>Input`, el schema de entrada del caso de uso, y le pasa el cuerpo que valida |
| No recibe entrada | Lo llama sin nada |
| No devuelve nada | Responde `204` sin cuerpo |

Los tests llaman al endpoint con sesión iniciada, y comprueban que responde 401 a quien no la tiene. Ejecutar el comando otra vez para el mismo endpoint no cambia nada.

## Bajo el camino de otro módulo

Cuando las entidades del módulo viven bajo las de otro, como las notas bajo un workspace, da un `--path` que empiece por la ruta y el parámetro de ese módulo:

```sh
newt add deps work/note workspace
newt add route work/note archive --path /workspaces/:workspaceId/notes/:noteId/archive
```

```text
  updated  src/contexts/work/modules/note/note.api.ts

Warnings:
  POST /workspaces/:workspaceId/notes/:noteId/archive is under workspace, so newt wrote no test for it: write one in note.module.test.ts

Next steps:
  bun test src/contexts/work/modules/note
```

```ts title="src/contexts/work/modules/note/note.api.ts"
      deps.workspace.api.item.post('/notes/:noteId/archive', {
        handler: ({ params }) => notes.archive({ id: params.noteId }),
      }),
```

- newt ve que la ruta está bajo `workspace` porque su primer segmento es el plural de otro módulo, seguido de un parámetro.
- El endpoint se escribe en `deps.workspace.api.item`, el grupo `/workspaces/:workspaceId` que da la api del workspace, con el resto del camino. Ahí `params.workspaceId` tiene tipo.
- Los endpoints que escribió `newt add module` siguen en la raíz de la API, en `endpoint`: muévelos al grupo a mano si van bajo él, `collection` e `item` incluidos.
- El módulo tiene que usar antes al otro: se lo da [`newt add deps`](/es/reference/cli/add-deps/).
- El id del otro módulo se llama como lo llama su grupo, `:workspaceId`: `/workspaces/:id/notes` se rechaza.
- `:workspaceId` es del grupo, así que newt no avisa de que el caso de uso no lo recibe.

## Avisos

- Un endpoint que recibe un cuerpo no recibe test: newt no sabe qué cuerpo enviar. Escribe uno en `<módulo>.module.test.ts`.
- Un endpoint bajo el camino de otro módulo tampoco recibe test. Escribe uno en `<módulo>.module.test.ts`.
- Se avisa de cada `:param` que no llega al caso de uso: léelo en `<módulo>.api.ts` como `params.<param>`.

## Siguientes pasos

- `bun test src/contexts/<contexto>/modules/<módulo>`

## Errores

- **Faltan argumentos**: `newt add route takes the module and the use case it calls`.
- **Un caso de uso que el módulo no tiene**: se rechaza; añádelo con [`newt add use-case`](/es/reference/cli/add-use-case/).
- **Un caso de uso con más de una entrada**: se rechaza; escribe su endpoint a mano en `<módulo>.api.ts`.
- **Una entrada que no es un schema del contrato del módulo**, sin `:<módulo>Id`: se rechaza; pon `:<módulo>Id` en `--path`, o escribe el endpoint a mano con el schema de su cuerpo.
- **Un `get` o `delete` para un caso de uso con entrada, sin `:<módulo>Id`**: se rechaza; añade `:<módulo>Id` o usa `post`, `put` o `patch`.
- **Un método o una ruta no válidos**: se rechaza, diciendo qué regla.
- **Un método y una ruta ya ocupados**: se rechaza, con el fichero que los tiene.
- **El id del otro módulo con otro nombre**: `'/workspaces/:id/notes' names workspace's id :id, and its group names it :workspaceId: give --path /workspaces/:workspaceId/notes`.
- **Un camino bajo un módulo que no usa**: `'/workspaces/:workspaceId/notes/:noteId/archive' is under workspace, and note does not use it: let it with newt add deps work/note workspace, and newt writes the endpoint on its group`.
- **La propia ruta del otro módulo**: `'/workspaces/:workspaceId' is workspace's own path: give the route a path under it, as /workspaces/:workspaceId/notes`.

Mira [HTTP y endpoints](/es/concepts/http/) y [API HTTP](/es/reference/http/).
