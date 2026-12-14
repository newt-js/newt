---
title: Estructura de un proyecto
description: Cada fichero y carpeta de un proyecto de newt, y para qué sirve.
sidebar:
  order: 4
---

Un proyecto de newt tiene siempre la misma distribución: unos pocos ficheros en la raíz, la conexión del backend en `src/`, y una carpeta por contexto en `src/contexts/`. Esta página los recorre todos.

El árbol es de un proyecto con un contexto, `tasks`, dos módulos, `task` y `project`, y una pieza de cada tipo que puede añadir el CLI.

## El árbol

```txt
newthub/
├── .env
├── .env.example
├── .gitignore
├── AGENTS.md
├── CLAUDE.md
├── eslint.config.ts
├── package.json
├── tsconfig.json
├── docs/newt/                         las guías de newt para agentes de IA, enlazadas desde AGENTS.md
│   ├── README.md                      cómo trabajar: comandos, distribución, reglas, qué guía leer
│   ├── modules.md
│   ├── data.md
│   ├── modules-together.md
│   ├── http.md
│   ├── testing.md
│   ├── contexts.md
│   ├── pages.md
│   ├── front.md
│   └── lint.md
├── data/                              se crea en el primer arranque
│   ├── databases/tasks/tasks.sqlite
│   └── files/tasks/
└── src/
    ├── index.ts
    ├── index.test.ts
    ├── auth.ts
    └── contexts/
        ├── contexts.ts
        └── tasks/
            ├── tasks.context.ts
            ├── pages/                     las pantallas que pinta el backend, si las tiene
            │   ├── tasks.pages.ts
            │   ├── signed-in.ts
            │   ├── task-list/
            │   │   ├── task-list.page.tsx
            │   │   ├── task-list.page.routes.ts
            │   │   └── task-rows/task-rows.region.tsx
            │   └── components/
            ├── migrations/
            │   ├── 00001_task_up.sql
            │   ├── 00001_task_down.sql
            │   ├── 00002_project_up.sql
            │   └── 00002_project_down.sql
            └── modules/
                ├── project/
                │   └── …
                └── task/
                    ├── index.ts
                    ├── task.ts
                    ├── task.fields.ts
                    ├── task.contract.ts
                    ├── task.repository.ts
                    ├── task.module.ts
                    ├── task.module.test.ts
                    ├── task.routes.ts
                    ├── task.deps.ts
                    ├── events/
                    │   ├── task-created.ts
                    │   └── task-completed.ts
                    ├── workers/
                    │   └── task.add-first-task.on.project.created.ts
                    ├── tasks/
                    │   └── task.remind-overdue.ts
                    ├── errors/
                    │   ├── task-not-found.ts
                    │   ├── already-done.ts
                    │   └── invalid-priority.ts
                    ├── attributes/
                    │   ├── task-id.ts
                    │   ├── priority.ts
                    │   └── priority.test.ts
                    └── services/
                        └── due-dates.ts
```

## Cómo se conectan los ficheros

Cada fichero abre el siguiente, desde `index.ts` hasta los módulos:

```mermaid
flowchart TD
  index[index.ts] --> contexts[contexts.ts]
  contexts --> ctx[tasks.context.ts]
  ctx --> auth[auth.ts]
  ctx --> task[task.module.ts]
  task --> routes[task.routes.ts]
  task --> repo[task.repository.ts]
```

- `index.ts` tiene `startBackend`: abre todos los contextos con `openContexts` y los sirve con `runContexts`. Ejecutado como programa, lo arranca en `PORT`.
- `contexts/contexts.ts` abre cada contexto, una línea por contexto.
- `tasks.context.ts` dice dónde responde (`siteOf('tasks')`), abre la base de datos, los ficheros y el router en `open` con `ContextBase.open`, le da al router `authenticate` (`auth.ts`), crea los módulos en `initialize`, dando a cada uno los que usa, y devuelve el contexto. Un módulo registra sus rutas y sus workers al crearse.

## Ficheros de la raíz

| Fichero | Para qué sirve |
|---|---|
| `package.json` | dependencias y scripts |
| `tsconfig.json` | configuración de TypeScript |
| `eslint.config.ts` | las reglas de la lint de newt |
| `.env` | tu configuración local y tus secretos |
| `.env.example` | las mismas claves, sin secretos |
| `.gitignore` | deja `node_modules`, `.env` y `data` fuera de git |
| `AGENTS.md` | para agentes de IA: arriba, el bloque de newt, entre `<!-- newt:start -->` y `<!-- newt:end -->`, los manda a `docs/newt/README.md`; debajo, las instrucciones propias de tu proyecto |
| `CLAUDE.md` | apunta a `AGENTS.md` |
| `docs/newt/` | las guías de newt: `README.md` (cómo trabajar, los comandos, la distribución, las reglas) y una por tarea: módulos, datos, módulos juntos, HTTP, tests, contextos y lint |

Los scripts de `package.json`:

| Script | Ejecuta |
|---|---|
| `bun run dev` | el backend, reiniciado en cada cambio |
| `bun run start` | el backend, una vez |
| `bun run test` | los tests |
| `bun run typecheck` | la comprobación de tipos (`bun check -b`) |
| `bun run lint` | la lint de newt |

`.env` guarda `PORT`, `PUBLIC_URL`, `FILES_SECRET`, y dos líneas por contexto: `<CONTEXTO>_DATABASE` y `<CONTEXTO>_FILES`. `newt init` escribe un `FILES_SECRET` aleatorio. Consulta [configuración](/es/reference/configuration/).

:::danger
`.env` guarda secretos y no se sube al repositorio. Sube `.env.example`, con sus secretos vacíos.
:::

## `data/`

Donde el backend guarda sus datos en tu ordenador. Aparece en el primer arranque.

- `data/databases/<contexto>/<contexto>.sqlite`: la base de datos SQLite de cada contexto. Los ficheros `-shm` y `-wal` que la acompañan son de SQLite.
- `data/files/<contexto>/`: los ficheros subidos de cada contexto.

Borra `data/` para empezar de nuevo con las bases de datos vacías. Los tests nunca la usan: funcionan en memoria.

## `src/`

| Fichero | Para qué sirve |
|---|---|
| `index.ts` | `startBackend`: abre los contextos y los sirve, en `PORT` |
| `index.test.ts` | comprueba que `/health-check` responde |
| `auth.ts` | `authenticate`: quién llama |
| `contexts/contexts.ts` | la lista de contextos que abre el backend |
| `test-database.ts` | solo en Postgres o MySQL: la base de datos de los tests de los módulos |

- `index.ts` también elige el clúster, que es lo que comparten varias instancias del backend, cuando no es el de memoria. Consulta [varias instancias](/es/guides/scaling/).
- `startBackend(port, { data: 'memory' })` lo guarda todo en memoria, para los tests: cada base de datos con sus migraciones, y los ficheros.
- `auth.ts` se explica en [autenticación](/es/guides/authentication/).

## Un contexto: `src/contexts/<contexto>/`

| Ruta | Para qué sirve |
|---|---|
| `<contexto>.context.ts` | abre el contexto: dónde responde, base de datos, router y ficheros en `open`, módulos en `initialize` |
| `migrations/` | ficheros SQL que crean y cambian las tablas |
| `modules/` | una carpeta por módulo |
| `pages/` | las pantallas que pinta el backend: una carpeta por página, con sus regiones, acciones y componentes dentro; `<context>.pages.ts` registra cada página en su camino. Consulta [construir páginas](/es/guides/pages/) |
| `scopes/` | los [scopes](/es/concepts/actor-and-scope/#scope) del contexto, como el espacio de trabajo actual; ningún comando la escribe |

- Las migraciones van por parejas: `<número>_<tabla>_up.sql` hace el cambio y `<número>_<tabla>_down.sql` lo deshace. El backend ejecuta las pendientes al abrir la base de datos. Consulta [base de datos y migraciones](/es/concepts/database/).
- Las rutas del contexto viven bajo `/<contexto>/api/`, y su app, si [le das una](/es/guides/app/), o sus páginas, si su base tiene `pages` (un `HttpRouter`), en `/<contexto>`: una cosa o la otra ahí, y otras apps o ficheros en caminos propios bajo él.

## Un módulo: `modules/<módulo>/`

### Los ficheros que tiene todo módulo

| Fichero | Para qué sirve |
|---|---|
| `<módulo>.ts` | la entidad: una tarea y sus reglas |
| `<módulo>.fields.ts` | qué es una tarea: sus campos y sus reglas, que comprueban la entidad y sus eventos |
| `<módulo>.contract.ts` | lo que cruza el módulo: su DTO, lo que recibe cada caso de uso, el filtro y el orden |
| `<módulo>.repository.ts` | guarda y carga tareas |
| `<módulo>.module.ts` | la clase del módulo: sus casos de uso |
| `<módulo>.routes.ts` | las rutas HTTP, cada una llama a un caso de uso |
| `<módulo>.module.test.ts` | los tests del módulo |
| `index.ts` | lo que otros módulos pueden importar de él: el tipo de su módulo, los tipos de su contrato, sus errores |

Consulta [entidades](/es/concepts/entities/), [schemas y DTOs](/es/concepts/schemas-and-dtos/), [repositorios](/es/concepts/repositories/), [casos de uso](/es/concepts/use-cases/) y [HTTP y rutas](/es/concepts/http/).

### Ficheros que aparecen cuando los necesitas

| Fichero | Lo añade | Para qué sirve |
|---|---|---|
| `<módulo>.deps.ts` | `newt add deps` | los otros módulos que usa este |
| `workers/<módulo>.<caso-de-uso>.on.<módulo>.<evento>.ts` | `newt add worker` | un caso de uso que se ejecuta con un evento de otro módulo |
| `tasks/<módulo>.<caso-de-uso>.ts` | `newt add task` | un caso de uso que se ejecuta según un cron |

Consulta [servicios y dependencias](/es/concepts/services-and-deps/), [eventos y suscripciones](/es/concepts/events/) y [tareas programadas](/es/concepts/schedules/).

### Carpetas

| Carpeta | Qué guarda |
|---|---|
| `events/` | un fichero por evento, como `task.completed` |
| `errors/` | un fichero por error que lanza el módulo |
| `attributes/` | valores con reglas, como un id o una prioridad |
| `services/` | lógica que comparten varios casos de uso |
| `workers/` | un fichero por worker, como `task.add-first-task.on.project.created.ts` |
| `tasks/` | un fichero por tarea programada, como `task.remind-overdue.ts` |

- Todo módulo empieza con un value object para su id (`task-id.ts`), un evento `created` y un error `not-found`.
- Un value object viene con su test y su propio error, como `priority.test.ts` e `invalid-priority.ts`.

Consulta [eventos](/es/concepts/events/), [errores](/es/concepts/errors/), [value objects](/es/concepts/value-objects/) y [servicios](/es/concepts/services-and-deps/).

:::tip
Casi nunca creas estos ficheros a mano. `newt add` escribe cada uno en su sitio, y la lint te avisa cuando algo está en otro.
:::
