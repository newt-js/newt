---
title: newt add context
description: Añade un contexto al backend, con su propia base de datos y sus propios ficheros.
sidebar:
  order: 3
---

`newt add context` añade un contexto: una parte de tu app con su propia base de datos, como `tasks` o `chat`. Abre el mismo tipo de base de datos y de almacenamiento de ficheros que el resto del backend.

## Uso

```sh
newt add context <name> [options]
```

## Argumentos

| Argumento | Significa |
|---|---|
| `name` | El nombre del contexto, como `tasks` o `web-session` |

## Opciones

| Opción | Por defecto | Significa |
|---|---|---|
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Reglas del nombre

- Letras minúsculas y dígitos, palabras unidas por `-`, empezando por una letra: `tasks`, `web-session`.
- No `api`: su app se serviría en `/api`, donde están las rutas.
- No `platform` ni `place`: `src/contexts/contexts.ts` abre cada contexto en una variable con su nombre, junto a esas dos.
- Con Postgres o MySQL, la base de datos se llama `<backend>__<contexto>`; con S3, el bucket es `<backend>--<contexto>`. Cada uno debe caber en 63 caracteres.

De `web-session`, newt saca `WebSession` (nombres de clases), `webSession` (variables) y `WEB_SESSION` (variables de entorno).

## Qué escribe

```sh
newt add context chat
```

```text
  created  src/contexts/chat/chat.context.ts
  created  src/contexts/chat/migrations/.gitkeep
  skipped  src/auth.ts (already exists)
  updated  .env
  updated  .env.example
  updated  src/contexts/contexts.ts

Next steps:
  bun run dev
```

```ts title="src/contexts/chat/chat.context.ts"
  static async open(
    platform: Platform,
    place: DataPlace,
  ): Promise<Chat_Context> {
    // Its app at /chat and its API at /chat/api, unless .env says otherwise.
    const site = siteOf('chat')
    const base = await ContextBase.open({
      name: 'chat',
      platform,
      place,
      site,
      database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
      storage: localFiles(),
    })
    base.router.authenticateWith(authenticate)
    const context = Chat_Context.initialize(base)
    return context
  }
```

- `<contexto>.context.ts` dice en `open` dónde responde el contexto, `siteOf('<contexto>')`: su API en `/<contexto>/api` y su app en `/<contexto>`, o en `<CONTEXTO>_HOST` si `.env` lo da. Si el backend ya tiene [el auth de newt](/es/reference/cli/add-auth/), en el host de `PUBLIC_URL`, como auth. Abre la base de datos, los ficheros y el router del contexto con `ContextBase.open`, le da a su router el `authenticate` de `src/auth.ts`, construye sus módulos en `initialize` y devuelve el contexto.
- `migrations/.gitkeep` mantiene la carpeta vacía hasta que el primer módulo escribe sus migraciones.
- `src/contexts/contexts.ts` recibe la línea que abre el contexto.
- `src/auth.ts` solo se escribe si falta.
- `.env` y `.env.example` reciben las variables del contexto, según la base de datos y los ficheros del backend:

| El backend usa | Variable añadida | Valor |
|---|---|---|
| `sqlite` | `CHAT_DATABASE` | `data/databases/chat/chat.sqlite` |
| `postgres` | `CHAT_DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/<backend>__chat` |
| `mysql` | `CHAT_DATABASE_URL` | `mysql://root:root@localhost:3306/<backend>__chat` |
| ficheros `local` | `CHAT_FILES` | `data/files/chat` |
| ficheros `s3` | `CHAT_S3_BUCKET` | `<backend>--chat` |

`memory` no añade nada. Los valores que ya están en `.env` se conservan.

## Siguientes pasos

- Con Postgres o MySQL: crea la base de datos del contexto en tu servidor, como dice `<CONTEXTO>_DATABASE_URL`.
- Con S3: pon en `<CONTEXTO>_S3_BUCKET` de `.env` su bucket.
- `bun run dev`

:::caution
Con Postgres o MySQL, este comando no crea la base de datos: créala en tu servidor antes de `bun run dev`.
:::

## Errores

- **Falta el argumento**: `newt add context takes the name of the context, as in newt add context shop`.
- **Un nombre no válido**: `'<name>' cannot name a context: lowercase words joined by -, as in shop or web-session`.
- **`api`**: se rechaza.
- **`platform` o `place`**: se rechaza.
- **Un nombre de base de datos o de bucket de más de 63 caracteres**: se rechaza; dale al contexto un nombre más corto.
- **El `package.json` del backend no dice ninguna base de datos ni almacenamiento de newt** (su clave `"newt"`): se rechaza, porque newt no sabe qué debe abrir el contexto. Escríbela como lo hace `newt init`: `"newt": { "database": "sqlite", "files": "local" }`.
- **No encuentra el backend**: mira [Visión general](/es/reference/cli/overview/#reglas-que-siguen-todos-los-comandos).

Mira [Contextos y módulos](/es/concepts/contexts-and-modules/).
