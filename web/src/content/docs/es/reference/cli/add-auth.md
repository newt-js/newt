---
title: newt add auth
description: Añade el auth de newt, el contexto de inicio de sesión de @newt-js/auth, junto a tus contextos.
sidebar:
  order: 3.5
---

`newt add auth` añade al backend el auth de newt: un proveedor OpenID Connect, como contexto propio, del paquete `@newt-js/auth`. Vive en `src/contexts/auth/`, junto a tus contextos, y `src/contexts/contexts.ts` lo abre igual que a ellos. Sus módulos y migraciones se quedan en el paquete.

## Uso

```sh
newt add auth [options]
```

## Opciones

| Opción | Por defecto | Significa |
|---|---|---|
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

```sh
newt add auth
```

```text
  created  src/contexts/auth/auth.context.ts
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

export class Auth_Context extends Newt_Auth_Context {

  static override open(
    platform: Platform,
    place: DataPlace,
  ): Promise<Auth_Context> {
    const site = {
      host: new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname,
      subdomains: true,
      app: '',
      api: '/auth/api',
    }
    return super.open(platform, place, site)
  }

}
```

- `auth.context.ts` exporta `Auth_Context`, que extiende el contexto del paquete. Su `open(platform, place)`, el mismo que el de cualquier contexto, dice dónde responde auth y abre el del paquete, `open(platform, place, site, app?)`, que devuelve el contexto. Es lo que [`newt add deps <context>/<module> auth`](/es/reference/cli/add-deps/) le da a un módulo.
- Su sitio pone la API de auth en `/auth/api`, en el host de `PUBLIC_URL` y en un subdominio suyo por cada aplicación: una aplicación `staff` tiene el emisor `http://staff.localhost:3000/auth/api`.
- `package.json` recibe `@newt-js/auth`, en la versión de la línea de comandos.
- `src/contexts/contexts.ts` recibe la línea que lo abre.
- `.env` y `.env.example` reciben sus variables:

| Variable | Valor |
|---|---|
| `AUTH_DATABASE` | `data/databases/auth/auth.sqlite`: auth va sobre SQLite, sea cual sea la base de datos del backend |
| `AUTH_FILES` | `data/files/auth` |
| `AUTH_SIGNING_KEYS_SECRET` | 32 bytes aleatorios en base64url en `.env`, con los que se cifran sus claves de firma; vacío en `.env.example` |
| `SMTP_URL`, `EMAIL_FROM` | vacíos: `bun run dev` escribe sus emails en la consola hasta que los pongas |

Los valores que ya estén en `.env` se mantienen. Si lo ejecutas otra vez, no cambia nada.

## Contextos en el mismo host

Un host que declara un contexto es solo de ese contexto: una petición a él nunca llega a un contexto que no da host. auth declara el host de `PUBLIC_URL`, así que los demás contextos responden también ahí, en sus propias rutas:

```ts title="src/contexts/staff/staff.context.ts"
    const site = {
      host: new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname,
      app: '/staff',
      api: '/staff/api',
    }
    const base = await ContextBase.open({ name: 'staff', platform, place, site, /* ... */ })
```

- `newt add context` los escribe así una vez que auth está.
- Por cada contexto que ya estaba, sin host, `newt add auth` lo dice en sus siguientes pasos: dale ese host en el `open` de su `<context>.context.ts`.

## Iniciar sesión a través de él

auth no tiene pantallas: cada app hace las suyas. Un contexto inicia la sesión de su gente a través de auth por OpenID Connect, como cliente de una de sus aplicaciones, con `@newt-js/auth/client`. Mira [autenticación](/es/guides/authentication/#el-auth-de-newt).
