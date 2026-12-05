---
title: newt publish
description: Publica un módulo de un contexto, para que los otros contextos que lo usan lleguen a sus casos de uso y sus eventos.
sidebar:
  order: 14
---

`newt publish` hace que otros contextos puedan llegar a un módulo de un contexto, como `user` en `auth`. Un módulo nuevo nace sin publicar: solo pueden usarlo los módulos de su propio contexto. Una vez publicado, un módulo de otro contexto que usa `auth` lo llama como `this.deps.auth.user` y se suscribe a sus eventos.

## Uso

```sh
newt publish <context>/<module> [options]
```

## Argumentos

| Argumento | Significa |
|---|---|
| `context/module` | Un módulo del backend, como `auth/user` |

## Opciones

| Opción | Por defecto | Significa |
|---|---|---|
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

```sh
newt publish auth/user
```

```text
  updated  src/contexts/auth/auth.context.ts

Next steps:
  let a module of another context use it: newt add deps <context>/<module> auth, and call this.deps.auth.user
```

```ts title="src/contexts/auth/auth.context.ts"
  public readonly user: User_Module
```

El contexto guarda cada módulo en un campo, `private` hasta que se publica. Ejecutar el comando otra vez no cambia nada (`up to date`).

## Siguientes pasos

- Deja que lo use un módulo de otro contexto: [`newt add deps`](/es/reference/cli/add-deps/) `<context>/<module> auth`, y llama a `this.deps.auth.user`.
- Ejecuta un caso de uso con uno de sus eventos: [`newt add subscription`](/es/reference/cli/add-subscription/) `<context>/<module> <use-case> --on auth/user/created`.

## Errores

- **Faltan argumentos o sobran**: `newt publish takes the context and the module it publishes, as in newt publish panel/workspace`.
- **Un contexto o módulo que no existe**: se rechaza, con el comando que lo añade.

Mira [Contextos y módulos](/es/concepts/contexts-and-modules/).
