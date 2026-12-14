---
title: Deploying
description: Run a newt backend in production, on any host that runs Bun.
sidebar:
  order: 7
---

Deploying a newt backend means running `bun src/index.ts` on a server, with the right environment variables and, on SQLite, a disk that survives restarts. There is no build step: Bun runs your TypeScript directly.

## What you need

- Bun 1.4 or later on the server, or a container image with it.
- Your project's code and its dependencies (`bun install`).
- The environment variables your contexts need.
- On SQLite or local files: a persistent folder for `data/`.

A backend on one machine, with SQLite and local files, looks like this:

```mermaid
flowchart TD
  users[Users] -->|HTTPS| proxy[Proxy or load balancer]
  proxy -->|HTTP on PORT| bun[bun src/index.ts]
  bun --> db[(data/databases/tasks/tasks.sqlite)]
  bun --> files[(data/files/tasks/)]
```

Everything under `data/` lives on a persistent volume.

## 1. Start the backend

The generated `package.json` has a `start` script:

```json title="package.json"
"scripts": {
  "start": "bun src/index.ts"
}
```

On the server:

```sh
bun install --production
bun run start
```

`--production` skips the dev dependencies (`@newt-js/cli`, lint, TypeScript): the backend does not need them to run.

On start, the backend:

1. Opens each context's database and runs its pending [migrations](/concepts/database/). If one fails, the backend stops with the error and serves nothing.
2. Serves HTTP on `PORT`.
3. Starts each context's worker and scheduled tasks.

:::note
Migrations run on every start, before the backend serves. You do not run them as a separate step.
:::

## 2. Set the environment variables

Bun reads `.env` from the folder you start in, but in production you usually set real environment variables in your host instead. A SQLite backend with local files needs:

| Variable | Example | What it is |
|---|---|---|
| `PORT` | `3000` | The HTTP port; `3000` if unset |
| `PUBLIC_URL` | `https://newthub.example.com` | The address users reach |
| `FILES_SECRET` | 64 hex characters | Signs file links |
| `TASKS_DATABASE` | `/app/data/databases/tasks/tasks.sqlite` | One per context |
| `TASKS_FILES` | `/app/data/files/tasks` | One per context |

- `PUBLIC_URL` and `FILES_SECRET` are required with local files; the backend does not start without them. `PUBLIC_URL` builds the links to uploaded files, so it must be the public address, with `https`.
- `FILES_SECRET` must have at least 32 characters. Generate one with `openssl rand -hex 32`.
- `TASKS_DATABASE` and `TASKS_FILES` fall back to `data/databases/tasks/tasks.sqlite` and `data/files/tasks`, relative to the folder you start in.

Other setups add or replace variables:

- Postgres or MySQL: `<CONTEXT>_DATABASE_URL` per context, required. See [Postgres](/guides/databases/postgres/) and [MySQL](/guides/databases/mysql/).
- Files on S3: `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION`, `S3_ENDPOINT`, and `<CONTEXT>_S3_BUCKET` per context. See [Files](/concepts/files/).
- Valkey cluster: `VALKEY_URL`. See [Running several instances](/guides/scaling/).

`.env.example` lists every variable your project reads. [Configuration and environment variables](/reference/configuration/) explains each one.

:::danger
Never commit `.env` or reuse the development `FILES_SECRET` in production. Anyone with the secret can sign links to your files.
:::

## 3. Keep data/ on a persistent disk

With SQLite and local files, everything your backend stores lives in `data/`: `data/databases/`, a folder per context with its `.sqlite` file (plus its `-wal` and `-shm` files), and `data/files/`, a folder per context. Mount a persistent volume there.

If your host gives each deploy a fresh disk, you lose that data on every deploy. Use a volume, or move to [Postgres](/guides/databases/postgres/) and files on S3.

Back the folder up: [SQLite](/guides/databases/sqlite/#back-up-a-live-database) shows how to copy a live database safely.

## 4. Check health

The generated backend serves a health route:

```sh
curl https://newthub.example.com/health-check
```

| State | Status | Body |
|---|---|---|
| Running | `200` | `{"status":"ok"}` |
| Stopping | `503` | `{"status":"stopping"}` |

Point your host's or load balancer's health check at `/health-check`. Each context also answers its own, as `/tasks/health-check`.

## 5. Stop gracefully

On `SIGTERM` or `SIGINT` the backend stops in order:

1. The health route answers `503`, and the server stops taking new connections.
2. Requests in progress finish, for up to 8 seconds.
3. Workers finish their running jobs, for up to 8 seconds. A job that does not finish in time goes back to the queue and runs again later.
4. Each context closes its database.

Your host only needs to send `SIGTERM` and wait about 30 seconds before it kills the process.

## A minimal Dockerfile

```dockerfile title="Dockerfile"
FROM oven/bun:1
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY . .

ENV PORT=3000
EXPOSE 3000
VOLUME /app/data

HEALTHCHECK CMD bun -e "fetch('http://localhost:3000/health-check') \
  .then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"

CMD ["bun", "run", "start"]
```

```text title=".dockerignore"
node_modules
data
.env
```

Build and run it with a named volume for `data/`, and the variables in a file kept on the server (`production.env`, outside git):

```sh
docker build -t newthub .
docker run -d -p 3000:3000 -v newthub-data:/app/data \
  --env-file production.env newthub
```

:::caution
Generate `FILES_SECRET` once and keep it in your host's secret settings. A new secret on every start breaks every file link issued before.
:::

## Behind a reverse proxy

Most hosts put a proxy or load balancer in front of your backend, which handles HTTPS. These serve options in `src/index.ts` matter then:

```ts title="src/index.ts"
return runContexts(contexts, {
  platformWithoutContexts: platform,
  serve: { port, development: DEVELOPMENT, trustProxy: 1, drainMs: 5000 },
})
```

- `trustProxy`: how many proxies stand in front of the backend. With `1`, newt takes the caller's IP from `X-Forwarded-For` and the host from `X-Forwarded-Host`. Without it, every request seems to come from the proxy, and [rate limits](/concepts/http/) by IP count everyone together. `0` by default.
- `drainMs`: on stop, how long to keep serving while the health route already answers `503`, so the load balancer stops sending traffic first. `0` by default.
- `hsts`: `true` adds a `Strict-Transport-Security` header (one year). Use it once your site is served only over HTTPS.

:::caution
Set `trustProxy` only to the number of proxies you really have. Too high, and a caller can fake their IP with their own `X-Forwarded-For` header.
:::

## Where a context answers

Each context answers under its name on the backend's address: its app at `/<context>`, its API at `/<context>/api`. Three variables move it, each one alone:

```sh
PANEL_APP=/                       # its app at the root
PANEL_API=/api                    # its API beside it
BACKOFFICE_HOST=backoffice.midominio.com
```

| URL | Answered by |
|---|---|
| `https://midominio.com/workspaces/12` | `panel`'s app, at `/` |
| `https://midominio.com/api/workspaces` | `panel`'s API, at `/api` |
| `https://midominio.com/shop/api/products` | `shop`, which says nothing |
| `https://backoffice.midominio.com/orders/12` | `backoffice`'s app, at the root of its host |
| `https://backoffice.midominio.com/backoffice/api/orders` | `backoffice`'s API |
| `https://backoffice.midominio.com/health-check` | the health |
| `https://midominio.com/backoffice/api/orders` | nothing: `404` |

- A context with a host answers there alone, and at no other host. At a host of its own its app is at the root, unless `<CONTEXT>_APP` says otherwise.
- Contexts share a host, or the backend's own address, at paths of their own. The longest path answers first, so an app at `/` takes only what no API or app under a longer path does. To a `POST` it never answers.
- Two contexts at one path of one host stop the backend before it starts.
- Point the host's DNS at the same server. Behind a proxy, set `trustProxy`: newt reads the host from `X-Forwarded-Host`.
- With local files, its file links are signed at its host, with the protocol of `PUBLIC_URL`, or else at `PUBLIC_URL`.
- Its app's pages say where it is and where its API is, in `<meta name="newt:app">` and `<meta name="newt:api">`.

Where it answers is in its code, so its agent sees it: the `open` of its generated `<context>.context.ts` reads `siteOf('backoffice')`, and gives there what `.env` should not move, `siteOf('backoffice', { app: '/', api: '/api' })`. It gives the site to `ContextBase.open`, whose router answers at `site.api` and `site.host`, and `runContexts` reads it from the context's base.

## Apps

A backend serves its contexts' apps from the same process. You build each one with your own tools; how newt serves it is in [Serving an app](/guides/app/). Its HTML pages get newt's Content-Security-Policy and `X-Frame-Options: DENY`: if the app loads scripts, styles or fonts from another origin, add them with the server's `csp` option.

A context may give pages instead of an app: painted on the server by an `HttpRouter` at its site's app path, its base's `pages`. Its site's app path takes its pages, or an app or files, never two; an app or files at a path of their own, such as `/spa`, sit beside its pages.
