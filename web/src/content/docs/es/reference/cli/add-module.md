---
title: newt add module
description: Añade un módulo a un contexto, con su entidad, casos de uso, endpoints, tabla y test.
sidebar:
  order: 4
---

`newt add module` añade un tipo de cosa a un contexto, como `task` en `tasks`. Escribe un módulo que ya funciona: una entidad, sus campos y su contrato, un repositorio, casos de uso para crear, leer, buscar, listar una página y contar, endpoints, una tabla y un test. El módulo nace sin publicar: solo pueden usarlo los módulos de su propio contexto.

## Uso

```sh
newt add module <context>/<module> [options]
```

## Argumentos

| Argumento | Significa |
|---|---|
| `context` | Un contexto del backend, como `tasks` |
| `module` | El nombre del módulo, en singular, como `task` o `price-change` |

## Opciones

| Opción | Por defecto | Significa |
|---|---|---|
| `--plural <name>` | reglas del inglés | Su plural, cuando las reglas fallan: `--plural people` |
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

- El plural nombra los endpoints (`/tasks`) y la variable del módulo (`tasks`).
- Las reglas añaden `s`; `es` tras `s x z ch sh`; `ies` para consonante más `y`; y `es` en las palabras en `-sis`. Conocen `child`, `person`, `man`, `woman`, `mouse`, `goose`, `foot`, `tooth`, `quiz`, `news`, `series` y `species`.

## Reglas del nombre

- Letras minúsculas y dígitos, palabras unidas por `-`, empezando por una letra: `task`, `price-change`. El plural sigue la misma forma.
- No una palabra que JavaScript se reserva (`class`, `delete`, `new`…).
- No un nombre que el código generado de newt usa para otra cosa (`module`, `base`, `router`, `events`, `id`, `entity`, `page`…).
- No un campo que tiene todo contexto: `name`, `base`, `start`, `stop`, `stop-worker` o `close`.
- Su plural no puede ser `files`: `/<contexto>/files` sirve los ficheros del contexto.
- No puede empezar por `newt-`: las tablas que empiezan por `newt_` son de newt.
- El nombre de la tabla (`price_change`) cabe en 63 caracteres, y el de su clase (`PriceChange`) en 50.

De `price-change`, newt saca `PriceChange`, `priceChange`, la tabla `price_change` y el plural `priceChanges` / `price-changes`.

## Qué escribe

```sh
newt add module tasks/task
```

```text
  created  src/contexts/tasks/modules/task/attributes/task-id.ts
  created  src/contexts/tasks/modules/task/task.fields.ts
  created  src/contexts/tasks/modules/task/task.contract.ts
  created  src/contexts/tasks/modules/task/events/task-created.ts
  created  src/contexts/tasks/modules/task/errors/task-not-found.ts
  created  src/contexts/tasks/modules/task/task.ts
  created  src/contexts/tasks/modules/task/task.repository.ts
  created  src/contexts/tasks/modules/task/task.module.ts
  created  src/contexts/tasks/modules/task/task.api.ts
  created  src/contexts/tasks/modules/task/index.ts
  created  src/contexts/tasks/modules/task/task.module.test.ts
  created  src/contexts/tasks/migrations/00001_task_up.sql
  created  src/contexts/tasks/migrations/00001_task_down.sql
  removed  src/contexts/tasks/migrations/.gitkeep (the folder has its migrations now)
  updated  src/contexts/tasks/tasks.context.ts
  created  src/contexts/tasks/tasks.api.ts

Next steps:
  bun test src/contexts/tasks/modules/task
  its endpoints ask for a session: write authenticate in src/auth.ts to call them from outside the tests
  other contexts reach it only once tasks publishes it: newt publish tasks/task
```

- Las migraciones reciben el siguiente número de la carpeta `migrations/` del contexto, y se escriben en el SQL del backend (SQLite, Postgres o MySQL).
- `<contexto>.context.ts` recibe la línea que arranca el módulo en `initialize`, y lo guarda en un campo privado.
- `<contexto>.api.ts`, la API del contexto, recibe los endpoints del módulo: `[...task.api.endpoints]`. El primer módulo de un contexto la crea, y añade `base.router.mount(tasksApi(modules))` al constructor del contexto, justo después de `super(...)`.
- El primer módulo de un contexto borra `migrations/.gitkeep`.
- `index.ts` es lo que otros módulos pueden importar de él: el tipo de su módulo, sus DTOs y sus errores.
- Los casos de uso son `create`, `get`, `find`, `paginate` y `count`, y el evento `created` está en el campo `events` del módulo: `created: new DomainEventEmitter(this.bus, Task_Created)`.
- Los endpoints, en `<módulo>.api.ts`, son `POST /<plural>`, `GET /<plural>` y `GET /<plural>/:<módulo>Id`, bajo `/<contexto>/api`. El módulo construye su api en su constructor, `this.api = taskApi(this)`. Además de sus `endpoints`, la api da `collection`, `group('/<plural>')`, e `item`, `group('/<plural>/:<module>Id')`: los grupos en los que escriben sus endpoints los módulos que viven bajo él (mira [`newt add route`](/es/reference/cli/add-route/#bajo-el-camino-de-otro-módulo)).
- Ejecutar el comando otra vez para el mismo módulo se salta todos los ficheros.

:::note
Los endpoints generados piden a alguien con sesión iniciada. Hasta que `authenticate` en `src/auth.ts` diga quién llama, responden 401 fuera de los tests. Mira [Autenticación](/es/guides/authentication/).
:::

## Siguientes pasos

- `bun test src/contexts/<contexto>/modules/<módulo>`
- Escribe `authenticate` en `src/auth.ts` para llamar a los endpoints desde fuera de los tests.
- Para que lo usen otros contextos, publícalo con [`newt publish`](/es/reference/cli/publish/).

## Errores

- **No es `<contexto>/<módulo>`**: `newt add module takes the context and the module, as in newt add module auth/oauth-signing-key`.
- **Un contexto que el backend no tiene**: `The backend has no context <context>: add it with newt add context <context>`.
- **Un nombre que incumple las reglas**: `'<name>' cannot name a module: …`, diciendo qué regla.
- **Un `--plural` no válido**: `'<plural>' cannot be the plural of <module>`.
- **`<contexto>.context.ts` no abre ninguna base de datos de newt**: se rechaza, porque newt no sabe en qué SQL escribir la tabla.

Mira [Contextos y módulos](/es/concepts/contexts-and-modules/) y [Entidades](/es/concepts/entities/).
