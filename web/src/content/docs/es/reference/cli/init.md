---
title: newt init
description: Crea un backend, o un monorepo con un primer backend, en una carpeta nueva o en la actual.
sidebar:
  order: 1
---

`newt init` crea un proyecto nuevo: un backend, o un monorepo (varios paquetes en un mismo repositorio) con su primer backend. newt crea backends, y después, con `newt add page`, `newt add region`, `newt add action`, `newt add dialog` y `newt add form`, las páginas que un contexto pinta en el servidor. Las pantallas de un contexto son esas páginas o una app de frontend, una cosa o la otra en el camino de app de su sitio; la app, si la hay, es cosa del proyecto, y puede hacerse con `@newt-js/client` y `@newt-js/react` (mira [Servir una app](/es/guides/app/#hazla-con-los-paquetes-de-newt)).

## Uso

```sh
newt init [name] [options]
bun create newt [name] [options]
```

## Argumentos

| Argumento | Significa |
|---|---|
| `name` | La carpeta y el nombre de paquete del proyecto. `.` usa la carpeta actual y nombra el paquete como ella. |

Sin nombre, en una terminal interactiva, `newt init` lo pregunta (sugiere `my-app`) y luego pregunta `A backend or a monorepo?`. Para un monorepo pregunta además `Its first backend's name, or none?` (sugiere `api`): un nombre va en `apps/`, una ruta como `services/core` se queda tal cual, y `none` deja el monorepo vacío. Sin terminal, o con `--json`, el nombre es obligatorio.

## Opciones

| Opción | Por defecto | Significa |
|---|---|---|
| `--db <database>` | `sqlite` | `sqlite`, `postgres`, `mysql` o `memory`: la base de datos de cada contexto |
| `--files <storage>` | `local` | `local`, `s3` o `memory` |
| `--cluster <cluster>` | `memory` | `memory` o `valkey`: lo que comparten las instancias del backend |
| `--port <port>` | `3000` | El puerto en el que sirve, de 1 a 65535 |
| `--monorepo` | no | Crea un monorepo, vacío salvo que des `--backend` |
| `--backend <folder>` | ninguno | La carpeta del primer backend, como `apps/api`; solo con `--monorepo` |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

- `--db` y `--files` deciden qué abre cada contexto del backend. Mira [Base de datos y migraciones](/es/concepts/database/) y [Ficheros](/es/concepts/files/).
- `--cluster valkey` es para [ejecutar varias instancias](/es/guides/scaling/). Los tests siguen usando el clúster en memoria.

## Reglas del nombre

- Letras minúsculas, dígitos y `- . _ ~`, con una letra o un dígito en cada extremo. Como mucho 214 caracteres. No `node_modules`.
- Un nombre que las incumple se rechaza con una sugerencia: `My App` sugiere `my-app`.
- `--backend` debe ser una carpeta dentro del monorepo, y su última parte sigue las mismas reglas.

## Qué escribe

```sh
newt init newthub
```

```text
  created  newthub/package.json
  created  newthub/tsconfig.json
  created  newthub/AGENTS.md
  created  newthub/eslint.config.ts
  created  newthub/docs/newt/README.md
  created  newthub/docs/newt/modules.md
  created  newthub/docs/newt/data.md
  created  newthub/docs/newt/modules-together.md
  created  newthub/docs/newt/http.md
  created  newthub/docs/newt/pages.md
  created  newthub/docs/newt/testing.md
  created  newthub/docs/newt/contexts.md
  created  newthub/docs/newt/lint.md
  created  newthub/docs/newt/front.md
  created  newthub/src/index.test.ts
  created  newthub/src/contexts/contexts.ts
  created  newthub/src/index.ts
  created  newthub/src/auth.ts
  created  newthub/.env
  created  newthub/.env.example
  created  newthub/.gitignore
  created  newthub/CLAUDE.md

Next steps:
  cd newthub
  bun install
  bun run dev
```

| Fichero | Cuándo |
|---|---|
| `src/test-database.ts` | Con `--db postgres` o `--db mysql`: la base de datos de los tests de los módulos, en memoria salvo que haya `TEST_DATABASE_URL` |
| `.env`, `.env.example` | Siempre: `PORT`, más las variables de `--files` (`PUBLIC_URL` y `FILES_SECRET` con `local`, las `S3_*` con `s3`) y de `--cluster valkey` (`VALKEY_URL`) |

Para qué sirve cada fichero: [Estructura de un proyecto](/es/start/project-structure/). Todas las variables: [Configuración](/es/reference/configuration/).

### AGENTS.md y las guías

`AGENTS.md` empieza con el bloque de newt, entre `<!-- newt:start -->` y `<!-- newt:end -->`: dice que el backend está hecho con newt, las reglas que siempre valen (crear cada pieza con la línea de comandos de newt, hacer los siguientes pasos que imprime, pasar `bun run typecheck`, `bun run test` y `bun run lint` tras cada cambio, no apagar nunca una regla del lint) y manda al agente a `docs/newt/README.md`. Debajo del bloque, el resto de `AGENTS.md` es tuyo: las instrucciones propias de tu proyecto. newt solo reescribe su bloque, y lo pone primero en un `AGENTS.md` que ya existía. `CLAUDE.md` apunta a `AGENTS.md`.

`docs/newt/README.md` le dice a un agente de código (o a una persona) cómo trabajar en el backend: una tabla de qué comando añade qué, la estructura del backend, cómo decidir dónde va cada cosa (un campo, un módulo o un contexto; una llamada, un evento o un flow), las reglas a tener en cuenta, y las guías a su lado, una por tipo de tarea:

| Guía | Léela antes de |
|---|---|
| `modules.md` | cambiar una entidad, un caso de uso, un error o un value object |
| `data.md` | añadir un campo, una migración, un filtro, una lectura o un id de otro módulo |
| `modules-together.md` | hacer que los módulos trabajen juntos: deps, eventos, suscripciones, flows, schedules |
| `http.md` | añadir rutas, inicio de sesión, guards o datos que pertenecen a una cuenta |
| `pages.md` | añadir o cambiar una página, una región, una acción o un componente de las pantallas de un contexto |
| `testing.md` | escribir o arreglar un test |
| `contexts.md` | añadir un contexto, usar uno desde otro, ficheros, email, `.env` |
| `lint.md` | un error del lint cuyo arreglo no es obvio |
| `front.md` | hacer la app de un contexto: sus pantallas, servicios, peticiones y aspecto |

Están escritas para el `--db` del backend: `data.md` escribe sus migraciones en el SQL de esa base de datos, `testing.md` dice cómo abren la base de datos los tests de los módulos (en memoria, o en `TEST_DATABASE_URL` con Postgres y MySQL), y `contexts.md` lista las filas de `.env` que recibe cada contexto. Con `--db memory`, dicen que no hay tablas ni migraciones.

### Un monorepo

```sh
newt init newthub --monorepo --backend apps/api
```

La raíz recibe su `package.json` (workspaces, y los scripts `dev`, `test`, `typecheck` y `lint` que se ejecutan en cada workspace), `AGENTS.md`, `.gitignore` y `CLAUDE.md`, y el backend va en `--backend` con los mismos ficheros de arriba. El `AGENTS.md` de la raíz también lleva el bloque de newt, con sitio para tus instrucciones debajo: el bloque apunta al `AGENTS.md` y las guías de cada backend, y dice que los comandos de newt se ejecutan en la carpeta del backend o con `--backend <folder>`.

Sin `--backend`, el monorepo queda vacío, con sus workspaces en `apps/`, y el último siguiente paso es `bunx newt add backend apps/<name>`.

### En una carpeta con ficheros

`newt init .` o una carpeta que ya existe también funcionan:

- Los ficheros que ya están se conservan (`skipped`). `package.json` y `.env` solo reciben lo que les falta.
- Un `tsconfig.json`, `src/index.ts` o `src/auth.ts` al que le falta lo que newt necesita se conserva, con un aviso que dice qué añadir.
- El `index.ts` que escribe `bun init`, si no ha cambiado, se borra, junto con su clave `"module"` en `package.json`: el backend arranca en `src/index.ts`.
- Si la carpeta ya es un backend, su base de datos, sus ficheros, su clúster y su `PORT` se conservan por encima de las opciones, con un aviso por cada uno que difiera.
- Otro `eslint.config.*` en la carpeta produce un aviso.

## Siguientes pasos

1. `cd <nombre>` (salvo que usaras `.`)
2. `bun install`
3. `bun run dev`, o `bunx newt add backend apps/<name>` en un monorepo vacío

## Errores

- **Un nombre no válido**: `'<name>' cannot name a folder and a package`, con una sugerencia.
- **Sin nombre, y sin terminal donde preguntarlo**: `newt init needs the project's name: newt init <name>, or newt init . for this folder`.
- **Más de un nombre**: `newt init takes one name, and was given …`.
- **`--backend` sin `--monorepo`**: `--backend says where a monorepo has its first backend: add --monorepo`.
- **`--backend` fuera del monorepo, o su raíz**: `--backend <folder> is not a folder inside the monorepo, as apps/api is`.
- **Ya es un monorepo, sin `--monorepo`**: se rechaza; añádele un backend con [`newt add backend`](/es/reference/cli/add-backend/).
- **Dentro de un monorepo**: se rechaza; usa [`newt add backend`](/es/reference/cli/add-backend/).
- **Dentro de otro backend**: se rechaza; crea el proyecto en una carpeta propia.
- **`--monorepo` sobre la carpeta de un backend**: se rechaza; un monorepo va en una carpeta propia.
- **Un `--db`, `--files`, `--cluster` o `--port` no válido**: se rechaza, con la lista de valores aceptados.
