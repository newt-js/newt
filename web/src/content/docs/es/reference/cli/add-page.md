---
title: newt add page
description: Añade una página a las páginas de un contexto, pintada en el servidor y compuesta con el kit; la primera prepara el backend para tener páginas.
sidebar:
  order: 15
---

`newt add page` añade una página que un contexto pinta en el servidor, en la ruta que dicen sus carpetas: `sales/orders/[id]` es `/sales/orders/:id`. El camino de app del sitio de un contexto sirve sus páginas, o una app o unos ficheros, nunca dos: en un contexto cuyo open le da a `ContextBase.open` una app o unos ficheros en `/` en `apps` o `files`, o unos que no sabe leer dónde, se niega. Una app en un camino propio, `{ path: '/spa', app }`, está bien. Cómo se escriben las páginas está en `docs/newt/pages.md` del backend.

## Uso

```sh
newt add page <contexto>/<ruta> [opciones]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `contexto/ruta` | Un contexto, y las carpetas de la página bajo su `pages/`, como `sales/orders` o `sales/orders/[id]`; el contexto solo es su primera página, en su raíz |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--title <título>` | las palabras de su carpeta | Su título, tal como lo dice su tarjeta |
| `--backend <carpeta>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

La primera página de un backend lo prepara para tener páginas, y la de un contexto las conecta; las siguientes solo escriben su página:

```sh
newt add page sales/orders
```

```text
  updated  package.json
  updated  tsconfig.json
  created  src/contexts/sales/pages/layout.tsx
  created  src/contexts/sales/pages/orders/page.tsx
  updated  src/contexts/sales/sales.context.ts

Next steps:
  bun install: the kit and the JSX its pages are written in
  compose it of the kit's components: @newt-js/ui-basecoat, never HTML nor styles of its own
  what it shows that changes on its own, newt add region; what it changes, newt add action
  link to it with its path as a string under its site's app path, which newt cannot read here (siteOf's is /sales unless SALES_HOST or SALES_APP say otherwise): `/orders`
```

- `package.json` recibe `@newt-js/ui-basecoat` y `@newt-js/html`, con la misma versión que da a `@newt-js/core`.
- `tsconfig.json` compila el JSX como `react-jsx` si no dice ningún JSX, y toma los `.tsx` si su propio `include` no lo hace. Nunca cambia el `jsxImportSource` del backend: cada `.tsx` de las páginas empieza por `/** @jsxImportSource @newt-js/html */`, así que la app de React de otro contexto se queda como está.
- `pages/layout.tsx`, el marco de todas las páginas, si el contexto no tiene uno: un `<Document>` con el nombre del contexto como título.
- El open del contexto le da a su base sus páginas, antes de devolver el contexto:

```ts title="src/contexts/sales/sales.context.ts"
const PAGES_FOLDER = join(import.meta.dir, 'pages')
// …
    context.base.pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
    return context
```

- No se escribe ningún fichero de rutas: un enlace a la página es un string, su ruta completa con la ruta de app de su sitio dentro. Los siguientes pasos la imprimen completa cuando el open del contexto escribe su sitio tal cual, `site: { app: '/sales', … }`: `` `/sales/orders/${id}` `` para `orders/[id]`. Un sitio hecho con `siteOf`, como aquí, está en `/<contexto>` salvo que `<CONTEXTO>_HOST` o `<CONTEXTO>_APP` digan otra cosa, y sus enlaces se mueven con él: `/sales/orders` tal como lo deja el `.env`. Un parámetro que no es un id que genera newt, como un slug, pasa por `encodeURIComponent`.
- Un backend con un `pages.gen.ts` de antes lo borra y escribe cada `href(…)` como su string: `href('/orders/:id', { id })` es `` `/sales/orders/${id}` ``.

Ejecutarlo otra vez para la misma página no cambia nada.
