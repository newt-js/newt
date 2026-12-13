---
title: newt add page
description: Añade una página a las páginas de un contexto, una carpeta con su página y sus rutas, registrada en su camino; la primera prepara el backend para tener páginas.
sidebar:
  order: 15
---

`newt add page` añade una página que un contexto pinta en el servidor: una carpeta bajo su `pages/`, con su página y sus rutas, registrada en su camino en `<context>.pages.ts`. El camino de app del sitio de un contexto sirve sus páginas, o una app o unos ficheros, nunca dos: en un contexto cuyo open le da a `ContextBase.open` una app o unos ficheros en `/` en `apps` o `files`, o unos que no sabe leer dónde, se niega. Una app en un camino propio, `{ path: '/spa', app }`, está bien. Cómo se escriben las páginas está en `docs/newt/pages.md` del backend.

## Uso

```sh
newt add page <contexto>/<página> [opciones]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `contexto/página` | Un contexto, y la carpeta de la página bajo su `pages/`, en kebab-case, como `sales/orders` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--path <camino>` | `/<página>` | Su camino bajo el prefijo de sus páginas, con sus parámetros como `:nombre`, como `/orders/:orderId`; `/` para la raíz |
| `--title <título>` | las palabras de su carpeta | Su título, tal como lo dice su tarjeta |
| `--backend <carpeta>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

La primera página de un backend lo prepara para tener páginas, y la de un contexto las conecta; las siguientes escriben su carpeta y la registran:

```sh
newt add page sales/orders
```

```text
  updated  package.json
  updated  tsconfig.json
  created  src/contexts/sales/pages/orders/orders.page.tsx
  created  src/contexts/sales/pages/orders/orders.page.routes.ts
  created  src/contexts/sales/pages/sales.pages.ts
  updated  src/contexts/sales/sales.context.ts

Next steps:
  bun install: the kit and the JSX its pages are written in
  compose it of the kit's components: @newt-js/ui-basecoat, never HTML nor styles of its own
  what it shows that changes on its own, newt add region sales/orders/<region>; what it changes, newt add action sales/orders/<action> --calls <module>.<useCase>
  who may see it, if not anyone: a guard, its group's middleware, in src/contexts/sales/pages/sales.pages.ts: router.group('/orders', { middleware: guard(…) })
  link to it with its path as a string under its site's app path, which newt cannot read here (siteOf's is /sales unless SALES_HOST or SALES_APP say otherwise): `/orders`
```

- `package.json` añade `@newt-js/ui-basecoat` y `@newt-js/html`, con la versión que da a `@newt-js/core`.
- `tsconfig.json` compila JSX como `react-jsx` si no dice ningún JSX, y toma los `.tsx` si su propio `include` no lo hace. Nunca cambia el `jsxImportSource` del backend: cada `.tsx` de páginas empieza con `/** @jsxImportSource @newt-js/html */`, así que una app de React de otro contexto se queda como está.
- `<página>.page.tsx`, la página: su documento entero, su marco también, un `<Document>` con su título, y una tarjeta del kit.

```tsx title="src/contexts/sales/pages/orders/orders.page.tsx"
export const OrdersPage = page(({ stylesheet, datastar, live }) => (
  <Document lang="en" title="Orders" stylesheet={stylesheet} datastar={datastar} live={live}>
    <Page>
      <Card title="Orders">
        <Text tone="muted">Orders</Text>
      </Card>
    </Page>
  </Document>
))
```

- `<página>.page.routes.ts`, sus rutas: la página, un GET en el camino de su grupo, donde `newt add region` y `newt add action` registran el resto.

```ts title="src/contexts/sales/pages/orders/orders.page.routes.ts"
export function registerOrdersPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', OrdersPage)
}
```

- `<context>.pages.ts`, que hace la primera página, registra cada una como un grupo del router de las páginas, en su camino:

```ts title="src/contexts/sales/pages/sales.pages.ts"
export function registerSalesPages(router: HttpRouter): void {
  registerOrdersPage(router.group('/orders'))
  registerOrderPage(router.group('/orders/:orderId'))
}
```

- Una página va detrás del guard tras el que están las páginas de su contexto: dentro del único grupo con middleware que tiene todas las páginas registradas hasta entonces, como `app.group('/invoices')` bajo `const app = router.group('', { middleware: signedIn })`. Cuando newt no sabe cuál, la registra en el router y avisa de que no la guarda ninguno.
- El open del contexto le da a su base sus páginas, registradas, antes de devolver el contexto:

```ts title="src/contexts/sales/sales.context.ts"
const PAGES_FOLDER = join(import.meta.dir, 'pages')
// …
    const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
    registerSalesPages(pages)
    context.base.pages = pages
    return context
```

- No se escribe ningún fichero de caminos: un enlace a la página es un string, su camino entero con el camino de app de su sitio dentro. Los siguientes pasos lo imprimen entero cuando el open del contexto escribe su sitio tal cual, `site: { app: '/sales', … }`: `` `/sales/orders/${orderId}` `` para `--path /orders/:orderId`. Un sitio hecho con `siteOf`, como aquí, está en `/<contexto>` salvo que `<CONTEXTO>_HOST` o `<CONTEXTO>_APP` digan otra cosa, y sus enlaces se mueven con él. Un parámetro que no es un id que hace newt, como un slug, pasa por `encodeURIComponent`.

Ejecutarlo otra vez para la misma página no cambia nada.
