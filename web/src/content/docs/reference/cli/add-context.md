---
title: newt add context
description: Adds a context to the backend, with its own database and its own files.
sidebar:
  order: 3
---

`newt add context` adds a context: a part of your app with its own database, such as `tasks` or `chat`. It opens the same kind of database and file storage as the rest of the backend.

## Usage

```sh
newt add context <name> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `name` | The context's name, as in `tasks` or `web-session` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## Name rules

- Lowercase letters and digits, words joined by `-`, starting with a letter: `tasks`, `web-session`.
- Not `api`: its app would be served at `/api`, where the routes are.
- Not `platform` or `place`: `src/contexts/contexts.ts` opens each context in a variable of its name, beside those two.
- With Postgres or MySQL, the database name is `<backend>__<context>`; with S3, the bucket is `<backend>--<context>`. Each must fit in 63 characters.

From `web-session`, newt makes `WebSession` (class names), `webSession` (variables) and `WEB_SESSION` (environment variables).

## What it writes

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

- `<context>.context.ts` says in `open` where the context answers, `siteOf('<context>')`: its API at `/<context>/api` and its app at `/<context>`, or at `<CONTEXT>_HOST` if `.env` gives one. Once the backend has [newt's auth](/reference/cli/add-auth/), at the host of `PUBLIC_URL`, as auth is. It opens the context's database, files and router with `ContextBase.open`, gives its router `authenticate` from `src/auth.ts`, builds its modules in `initialize`, and returns the context.
- `migrations/.gitkeep` keeps the empty folder until the first module writes its migrations.
- `src/contexts/contexts.ts` gets the line that opens the context.
- `src/auth.ts` is written only if it is missing.
- `.env` and `.env.example` get the context's variables, by the backend's database and files:

| Backend uses | Variable added | Value |
|---|---|---|
| `sqlite` | `CHAT_DATABASE` | `data/databases/chat/chat.sqlite` |
| `postgres` | `CHAT_DATABASE_URL` | `postgres://postgres:postgres@localhost:5432/<backend>__chat` |
| `mysql` | `CHAT_DATABASE_URL` | `mysql://root:root@localhost:3306/<backend>__chat` |
| `local` files | `CHAT_FILES` | `data/files/chat` |
| `s3` files | `CHAT_S3_BUCKET` | `<backend>--chat` |

`memory` adds nothing. Values already in `.env` are kept.

## Next steps

- With Postgres or MySQL: create the context's database in your server, as `<CONTEXT>_DATABASE_URL` says.
- With S3: set `<CONTEXT>_S3_BUCKET` in `.env` to its bucket.
- `bun run dev`

:::caution
With Postgres or MySQL, this command does not create the database: create it in your server before `bun run dev`.
:::

## Errors

- **A bad name**: `'<name>' cannot name a context: lowercase words joined by -, as in shop or web-session`.
- **`api`**: refused.
- **A database or bucket name over 63 characters**: refused; give the context a shorter name.
- **Missing argument**: `newt add context takes the name of the context, as in newt add context shop`.
- **`platform` or `place`**: refused.
- **The backend's `package.json` says no database or storage of newt's** (its `"newt"` key): refused, since newt cannot tell what the context should open. Write it as `newt init` does: `"newt": { "database": "sqlite", "files": "local" }`.
- **No backend found**: see [Overview](/reference/cli/overview/#rules-every-command-follows).

See [Contexts and modules](/concepts/contexts-and-modules/).
