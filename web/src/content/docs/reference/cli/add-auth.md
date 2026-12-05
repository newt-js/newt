---
title: newt add auth
description: Adds newt's auth, the context of sign-in of @newt-js/auth, beside your contexts.
sidebar:
  order: 3.5
---

`newt add auth` adds newt's auth to the backend: an OpenID Connect provider, as a context of its own, from the package `@newt-js/auth`. It sits in `src/contexts/auth/`, beside your contexts, and `src/contexts/contexts.ts` opens it as it opens them. Its modules and migrations stay in the package.

## Usage

```sh
newt add auth [options]
```

## Options

| Option | Default | Meaning |
|---|---|---|
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt add auth
```

```text
  created  src/contexts/auth/auth.context.ts
  created  src/contexts/auth/auth.site.ts
  updated  package.json
  updated  .env
  updated  .env.example
  updated  src/contexts/contexts.ts

Next steps:
  bun install: @newt-js/auth is a dependency now
  sign a context's people in through auth with @newt-js/auth/client: docs/newt/contexts.md#auth says how
  bun run dev
```

```ts title="src/contexts/auth/auth.context.ts"
import { Auth_Context as Newt_Auth_Context } from '@newt-js/auth'
// …
import { authSite }                            from './auth.site'

export type Auth_Context = Newt_Auth_Context

export const Auth_Context = {

  open(
    platform: Platform,
    place: DataPlace,
  ): Promise<ContextToRun & { context: Auth_Context }> {
    return Newt_Auth_Context.open(platform, place, authSite())
  },

}
```

- `auth.context.ts` exports `Auth_Context` twice. As a value, it opens the package's context where `auth.site.ts` says, with the same `open(platform, place)` as every context. As a type, it is the package's context, which [`newt add deps <context>/<module> auth`](/reference/cli/add-deps/) gives a module.
- `auth.site.ts` puts auth's API at `/auth/api`, at the host of `PUBLIC_URL`, and at a subdomain of it for each application: an application `staff` has the issuer `http://staff.localhost:3000/auth/api`.
- `package.json` gets `@newt-js/auth`, at the version of the command line.
- `src/contexts/contexts.ts` gets the line that opens it.
- `.env` and `.env.example` get its variables:

| Variable | Value |
|---|---|
| `AUTH_DATABASE` | `data/databases/auth/auth.sqlite`: auth is on SQLite, whatever the backend's database |
| `AUTH_FILES` | `data/files/auth` |
| `AUTH_SIGNING_KEYS_SECRET` | 32 random bytes in base64url in `.env`, which its signing keys are encrypted with; empty in `.env.example` |
| `SMTP_URL`, `EMAIL_FROM` | empty: `bun run dev` writes its emails to the console until you set them |

Values already in `.env` are kept. Run it again and it changes nothing.

## Contexts at the same host

A host that a context takes is that context's alone: a request to it never reaches a context that gives no host. auth takes the host of `PUBLIC_URL`, so every other context answers there too, at its own paths:

```ts title="src/contexts/staff/staff.site.ts"
export function staffSite(): Site {
  const host = new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname
  return siteOf('staff', { host, app: '/staff', api: '/staff/api' })
}
```

- `newt add context` writes them so once auth is there.
- For each context that was there before, at no host, `newt add auth` says so in its next steps: give it that host in its `<context>.site.ts`.

## Signing in through it

auth has no screens: each app makes its own. A context signs its people in through auth over OpenID Connect, as a client of one of its applications, with `@newt-js/auth/client`. See [authentication](/guides/authentication/#newts-auth).
