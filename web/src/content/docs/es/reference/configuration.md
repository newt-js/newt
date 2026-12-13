---
title: Configuración
description: Cada fichero, script, variable de entorno y opción de arranque que configura un proyecto newt.
sidebar:
  order: 5
---

Esta página recoge todo lo que configuras en un proyecto newt: sus ficheros, sus scripts, sus variables de entorno y las opciones del código que lo arranca. Todo lo escriben `newt init` y `newt add`; para cambiarlo, editas los ficheros.

## Ficheros

| Fichero | Qué configura |
|---|---|
| `package.json` | Scripts, dependencias, los `overrides` que necesita el lint, y `newt: { database, files }`: lo que [`newt add context`](/es/reference/cli/add-context/) da a cada contexto nuevo. |
| `.env` | Tus variables de entorno. Bun lo carga solo. Git lo ignora. |
| `.env.example` | Las mismas variables sin secretos, para subir al repositorio. |
| `tsconfig.json` | TypeScript del backend. |
| `eslint.config.ts` | El lint, [`@newt-js/lint`](/es/reference/lint/). |
| `src/index.ts` | `startBackend`: la plataforma, los contextos y el servidor. Ejecutado como `bun src/index.ts`, arranca el backend en `PORT`. |
| `src/index.test.ts` | Arranca el backend entero en memoria y comprueba su salud. |
| `src/contexts/contexts.ts` | `openContexts`: qué contextos abre el backend, cada uno después de los que usa. |
| `src/contexts/<contexto>/<contexto>.context.ts` | El contexto: `open` dice dónde responde (`siteOf('<contexto>')`, mira [Sitios](/es/reference/http/#sitios)) y crea su `ContextBase` con `ContextBase.open`, que abre sus datos (su base de datos, sus ficheros y su email) y hace su router; `initialize` monta sus módulos. |
| `src/contexts/<contexto>/migrations/` | Las migraciones del contexto. |
| `src/test-database.ts` | La base de datos de un test de módulo: solo con Postgres o MySQL. Mira [Tests](#tests). |
| `src/auth.ts` | Quién llama al backend: mira [Autenticación](/es/guides/authentication/). |
| `AGENTS.md`, `CLAUDE.md`, `docs/newt/` | Lo que lee un agente para trabajar en el backend: cómo trabajar, y una guía por tema. |

:::note
Cuando un comando añade variables, agrega las que faltan a `.env` y `.env.example` y nunca cambia un valor que ya tengas.
:::

## Scripts

El `package.json` de un backend:

| Script | Ejecuta | Hace |
|---|---|---|
| `dev` | `NODE_ENV=development bun --watch src/index.ts` | Arranca el backend y lo reinicia con cada cambio. Los errores se ven enteros. |
| `start` | `bun src/index.ts` | Arranca el backend. |
| `test` | `bun test` | Ejecuta los tests. |
| `typecheck` | `bun check -b` | Comprueba los tipos del backend. Lo que comprobó se guarda en `node_modules/.cache/tsc`, así la siguiente vez va más rápido. |
| `lint` | `bun --bun eslint` | Ejecuta el lint con Bun. |

En un [monorepo](/es/guides/monorepo/), el `package.json` raíz tiene `dev`, `test`, `typecheck` y `lint`, y cada uno ejecuta `bun run --filter '*' <script>` en todos los workspaces.

### Overrides

El parser del lint necesita la API de TypeScript 6, use tu proyecto el TypeScript que use. Por eso `package.json` la fija para los paquetes de `typescript-eslint`:

```json title="package.json"
"overrides": {
  "typescript-eslint": {
    "typescript": "npm:@typescript/typescript6@6.0.2"
  },
  "@typescript-eslint/parser": {
    "typescript": "npm:@typescript/typescript6@6.0.2"
  }
}
```

La lista real tiene nueve entradas: `typescript-eslint`, `@typescript-eslint/eslint-plugin`, `parser`, `project-service`, `tsconfig-utils`, `type-utils`, `typescript-estree`, `utils` y `ts-api-utils`. En un monorepo van en el `package.json` raíz, el único cuyos overrides lee Bun.

:::caution
No quites estos overrides, aunque tu proyecto use otro TypeScript. El parser del lint necesita TypeScript 6, y son ellos los que le dan esa versión.
:::

## Variables de entorno

`<CONTEXTO>` es el nombre del contexto en mayúsculas, con `-` como `_`: `tasks` da `TASKS`, `web-session` da `WEB_SESSION`. Qué variables tiene un proyecto depende de los `--db`, `--files` y `--cluster` que elegiste en [`newt init`](/es/reference/cli/init/).

Cuando el backend arranca con `data: 'memory'` (sus tests), no lee ninguna variable de base de datos, ficheros ni clúster. Cada variable la lee el adaptador que un contexto abre en `ContextBase.open` (`sqlite()`, `postgres()`, `localFiles()`, `s3Files()`, `smtpEmail()`…), o `siteOf` para el host de un contexto. Si falta una obligatoria, el arranque se detiene con `<NAME> is not set: see .env.example`.

### Servidor

| Nombre | Significado | Por defecto | Ejemplo |
|---|---|---|---|
| `PORT` | El puerto en el que sirve el backend. Se lee en `src/index.ts`. | `3000` | `PORT=3000` |

`newt init --port` lo escribe en `.env`.

### El host de un contexto

| Nombre | Significado | Por defecto |
|---|---|---|
| `<CONTEXTO>_HOST` | El host en el que responde el contexto, solo él. Mira [Dónde responde un contexto](/es/guides/deploy/#dónde-responde-un-contexto). | ninguno |
| `<CONTEXTO>_APP` | La ruta de su app, `/` para la raíz. | `/<contexto>`, o `/` en su host |
| `<CONTEXTO>_API` | La ruta de su API. | `/<contexto>/api` |

### Base de datos (`--db`)

| Nombre | Con | Significado | Por defecto |
|---|---|---|---|
| `<CONTEXTO>_DATABASE` | `sqlite` (por defecto), `sqlite()` | Ruta del fichero SQLite del contexto. | `data/databases/<contexto>/<contexto>.sqlite` |
| `<CONTEXTO>_DATABASE_URL` | `postgres`, `postgres()` | URL de la base de datos Postgres del contexto. Obligatoria. | ninguno |
| `<CONTEXTO>_DATABASE_URL` | `mysql`, `mysql()` | URL de la base de datos MySQL del contexto. Obligatoria. | ninguno |

Lo que newt escribe en `.env` para un contexto `tasks` de un backend `demo`, una línea por base de datos:

```sh
TASKS_DATABASE=data/databases/tasks/tasks.sqlite
TASKS_DATABASE_URL=postgres://postgres:postgres@localhost:5432/demo__tasks
TASKS_DATABASE_URL=mysql://root:root@localhost:3306/demo__tasks
```

Con `--db memory` (`memoryDatabase()`) no hay variable: los datos viven en memoria y se pierden al reiniciar.

Para Postgres y MySQL, newt escribe como nombre de base de datos `<backend>__<contexto>` (los dos en minúsculas, otros caracteres como `_`), así dos backends nunca comparten una. Esa base de datos la creas tú en tu servidor. Mira [Postgres](/es/guides/databases/postgres/) y [MySQL](/es/guides/databases/mysql/).

### Ficheros (`--files`)

Con `local` (por defecto, `localFiles()`):

| Nombre | Significado | Por defecto | Ejemplo |
|---|---|---|---|
| `PUBLIC_URL` | La dirección pública del backend, para construir las URLs de los ficheros. Obligatoria. Un contexto con host propio solo toma su esquema. | ninguno (se escribe como `http://localhost:<puerto>`) | `PUBLIC_URL=https://newthub.example.com` |
| `FILES_SECRET` | Clave que firma las URLs de los ficheros. Obligatoria, de 32 caracteres o más. | ninguno (`newt init` escribe una aleatoria en `.env`, vacía en `.env.example`) | `FILES_SECRET=f53a3e6c…` |
| `<CONTEXTO>_FILES` | Carpeta donde el contexto guarda sus ficheros. | `data/files/<contexto>` | `TASKS_FILES=data/files/tasks` |

Con `s3` (`s3Files()`):

| Nombre | Significado | Por defecto | Ejemplo |
|---|---|---|---|
| `S3_ACCESS_KEY_ID` | Clave de acceso. Obligatoria. | ninguno | |
| `S3_SECRET_ACCESS_KEY` | Clave secreta. Obligatoria. | ninguno | |
| `S3_REGION` | Región. | `us-east-1` | `S3_REGION=eu-west-1` |
| `S3_ENDPOINT` | Endpoint de un servicio compatible con S3. | ninguno | `S3_ENDPOINT=http://localhost:9000` |
| `<CONTEXTO>_S3_BUCKET` | El bucket del contexto. Obligatoria. | ninguno (se escribe como `<backend>--<contexto>`) | `TASKS_S3_BUCKET=demo--tasks` |

:::danger[FILES_SECRET en producción]
Da a cada despliegue su propio secreto aleatorio de 32 caracteres o más, y nunca subas `.env` al repositorio. Quien tenga el secreto puede firmar URLs de ficheros; si lo cambias, las URLs ya entregadas dejan de funcionar.
:::

Con `--files memory` (`memoryFiles()`) no hay variable. Mira [Ficheros](/es/concepts/files/).

### Clúster (`--cluster`)

Con `--cluster valkey`:

| Nombre | Significado | Por defecto | Ejemplo |
|---|---|---|---|
| `VALKEY_URL` | El servidor Valkey (o Redis) que comparten las instancias, leído en `src/index.ts`. | el de Bun: `REDIS_URL` y, si no, `valkey://localhost:6379` (`newt init` escribe `redis://localhost:6379`) | `redis://localhost:6379` |

Con `memory` (por defecto) no hay variable. Mira [Varias instancias](/es/guides/scaling/).

### Email

Solo para un contexto que abre su email con `smtpEmail()`. Mira [Email](/es/concepts/email/).

| Nombre | Qué es | Por defecto |
|---|---|---|
| `SMTP_URL` | El servidor por el que salen, `smtp://usuario:clave@host:587`. Obligatoria, salvo en desarrollo (`NODE_ENV=development`), donde sin ella los emails se escriben en la consola. | ninguno |
| `EMAIL_FROM` | De quién son. Obligatoria con `SMTP_URL`, salvo que el contexto tenga la suya. | ninguno |
| `<CONTEXTO>_EMAIL_FROM` | De quién son los de un contexto. | `EMAIL_FROM` |

### Tests

Con `--db postgres` o `--db mysql`:

| Nombre | Significado | Por defecto | Ejemplo |
|---|---|---|---|
| `TEST_DATABASE_URL` | Un servidor donde los tests de los módulos pueden crear y borrar bases de datos. Cada test recibe una base de datos nueva con las migraciones del contexto. | ninguno: los tests usan una base de datos en memoria | `postgres://postgres:postgres@localhost:5432/postgres` |

La lee `src/test-database.ts`, que solo existe con Postgres o MySQL. Con SQLite, los tests de los módulos ejecutan las migraciones del contexto sobre una base de datos SQLite en memoria. Mira [Testing](/es/guides/testing/).

## startBackend

`src/index.ts` exporta la función que lo arranca todo, y la llama cuando se ejecuta:

```ts title="src/index.ts"
/** bun run dev: errors show in full. */
const DEVELOPMENT = Bun.env.NODE_ENV === 'development'

export async function startBackend(
  port: number,
  { data = 'configured' }: { data?: DataPlace } = {},
): Promise<RunningContexts> {
  const platform = new Platform()
  const contexts = await openContexts(platform, data)
  return runContexts(contexts, {
    platformWithoutContexts: platform,
    serve: { port, development: DEVELOPMENT },
  })
}

if (import.meta.main) {
  const running = await startBackend(Number(Bun.env.PORT || 3000))
  console.log(`Listening on ${running.server?.url}`)
}
```

| Parámetro | Significado | Por defecto |
|---|---|---|
| `port` | El puerto en el que sirve. | ninguno (ejecutado como script, pasa `PORT`, o `3000`) |
| `data` | Un `DataPlace`: `'configured'` abre los datos de cada contexto donde dice el entorno; `'memory'` abre otros nuevos en memoria, que se pierden al parar, como quieren los tests. | `'configured'` |

Con `--cluster valkey`, también crea el clúster de la plataforma: `new MemoryCluster()` con `data: 'memory'`, y `new ValkeyCluster(Bun.env.VALKEY_URL)` si no.

Devuelve `RunningContexts`: `server`, `context(name)` y `stop()`. Mira [API HTTP](/es/reference/http/).

## Platform

Lo que comparten todos los contextos del backend. `new Platform(options?)`, de `@newt-js/core/application`:

| Opción | Significado | Por defecto |
|---|---|---|
| `cluster` | Lo que comparten las instancias: `new MemoryCluster()` o `new ValkeyCluster(url?)`. | `new MemoryCluster()` |
| `logger` | A dónde van los logs. | `new ConsoleLogger()` |
| `observability` | A dónde van las trazas y las métricas. | ninguno (no se registra nada) |

`platform.useLogger(logger)` y `platform.useObservability(observability)` los cambian después. Mira [Logs y observabilidad](/es/concepts/logs/).

## runContexts

`runContexts(contexts, options)`, de `@newt-js/core/http`, arranca los workers de los contextos y el servidor, y los detiene con `SIGINT` y `SIGTERM`.

| Opción | Significado | Por defecto |
|---|---|---|
| `serve` | Las opciones del servidor (las de la tabla siguiente), sin `routers`: sirve el router y la app de cada contexto. | sin servidor compartido |
| `signals` | Detenerse con `SIGINT` y `SIGTERM`. | `true` |
| `stopTimeoutMs` | Cuánto puede tardar cada paso de la parada. | `8000` |
| `platformWithoutContexts` | La plataforma que se usa cuando no hay contextos. Si hay contextos, tiene que ser la suya. | ninguno |

Las opciones de `serve` que usa el proyecto generado:

| Opción | Significado | Por defecto |
|---|---|---|
| `port` | El puerto. Obligatoria. | ninguno |
| `development` | El modo de desarrollo de Bun: un error responde con su página entera, no con el JSON de newt. El `src/index.ts` generado lo activa con `bun run dev`. | `false` |
| `health` | Responde a `GET /health-check` con `{ "status": "ok" }` (`503` y `"stopping"` mientras se detiene), y `GET /<contexto>/health-check` para cada contexto. `false` lo apaga. | activado |

`serve` tiene más opciones (`maxBodyBytes`, `trustProxy`, `securityHeaders`, `hsts`, `csp`, `frontend`, `proxy`, `drainMs`, `idleTimeoutSeconds`, `routes`). Mira [API HTTP](/es/reference/http/).

## Opciones de un contexto

Cada contexto crea un `ContextBase` en el `open` de su `<contexto>.context.ts`, con [`ContextBase.open`](/es/reference/core/#contextbaseopen), que abre sus datos y hace su router:

```ts title="src/contexts/tasks/tasks.context.ts"
const site = siteOf('tasks')
const base = await ContextBase.open({
  name: 'tasks',
  platform,
  place,
  site,
  database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
  storage: localFiles(),
})
```

| Opción | Significado | Por defecto |
|---|---|---|
| `name` | El nombre del contexto. Sin `:`. | ninguno |
| `platform` | La plataforma compartida. | ninguno |
| `place` | `'configured'`, donde diga `.env`, o `'memory'`, como quieren los tests. | ninguno |
| `site` | Dónde responde: `{ host?, subdomains?, app, api }`. Su router está en `site.api`, en `site.host`. | `/<contexto>` y `/<contexto>/api`, en cualquier host |
| `apps` | Sus apps, cada una `{ path, app }`: `app` es la carpeta donde se construyó, o la dirección de su servidor de desarrollo, en `path` bajo el camino de app de su sitio. Mira [Servir una app](/es/guides/app/). | ninguna |
| `files` | Sus carpetas servidas tal cual, cada una `{ path, folder }` bajo el camino de app de su sitio. Mira [Ficheros tal cual](/es/guides/app/#ficheros-tal-cual). | ninguno |
| `routes` | Las opciones de todas sus rutas: `cors`, `public`… | ninguna |
| `database` | `{ adapter, migrations }`: el adaptador de su base de datos (`sqlite()`, `postgres()`, `mysql()`) y la carpeta de sus migraciones. | ninguno |
| `storage` | Dónde se guardan sus ficheros: `localFiles()` o `s3Files()`. | ninguno |
| `email` | Lo que envía sus emails: `smtpEmail()`. | ninguno: enviar un email lanza un error |
| `clock` | El reloj del que lee la hora. | el reloj del sistema |
| `worker` | Los ajustes del worker: `concurrency`, `pollMs`, `leaseMs`, `backoffMs`, `maxBackoffMs`, `keepDoneMs`, `seenEveryMs`, `orphansCheckEveryMs`. | mira [@newt-js/core](/es/reference/core/) |
| `writeRule` | `'off'`, `'warn'` o `'error'`: qué pasa cuando un caso de uso escribe en otro módulo fuera de un worker, o guarda dos módulos en una transacción. | `'error'` |
| `guardRule` | `'off'`, `'warn'` o `'error'`: qué pasa cuando un guardado lee tablas pero no protege nada. | `'error'` |
| `conflictRetries` | `{ times, duplicates, backoffMs }`: cómo reintenta un caso de uso cuando su escritura entra en conflicto. | `{ times: 3, duplicates: 1, backoffMs: 10 }` |

## TypeScript

```json title="tsconfig.json"
{
  "compilerOptions": {
    "lib": ["ESNext"],
    "target": "ESNext",
    "module": "Preserve",
    "moduleDetection": "force",
    "moduleResolution": "bundler",
    "types": ["bun"],
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "incremental": true,
    "tsBuildInfoFile": "node_modules/.cache/tsc/tsconfig.tsbuildinfo",
    "strict": true,
    "skipLibCheck": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true
  },
  "include": ["**/*.ts"],
  "exclude": ["node_modules"]
}
```

## ESLint

```ts title="eslint.config.ts"
import { newt } from '@newt-js/lint'

export default newt({
  root: import.meta.dirname,
  contexts: { folder: 'src/contexts' },
})
```

Opciones y reglas: [Reglas de lint](/es/reference/lint/).
