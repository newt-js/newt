---
title: "@newt-js/angular"
description: Lo que usa una app de Angular para hablar con su backend de newt.
sidebar:
  order: 2.8
---

`@newt-js/angular` es lo que usa una app de Angular para hablar con la API de su contexto. No tiene dependencias, y se publica construido, un módulo ES con su `.d.ts`, porque el builder de Angular nunca compila el TypeScript de otro paquete. Cómo se sirve una app está en [Servir una app](/es/guides/app/); sus componentes son [`@newt-js/ui`](/es/guides/ui/).

```sh
bun add @newt-js/angular
```

## Requester

Lo que extiende cada cliente de la API. Dice su `path` y un método por petición, con `this.get(path, params)`, `this.post(path, body, headers)`, `this.put`, `this.patch` y `this.delete`. Envía y lee JSON, deja fuera un query param que sea `undefined`, envía las cookies y convierte una respuesta fallida en un `ApiError`.

```ts
@Injectable({ providedIn: 'root' })
export class TasksApi extends Requester {

  protected readonly path = '/tasks'

  list(params: { status?: string | undefined, cursor?: string | undefined }) {
    return this.get<Page<TaskDTO>>('', params)
  }

}
```

- `Requester.baseUrl`: donde empieza cada camino, `/api` si no se dice otra cosa. La app lo pone al arrancar, `Requester.baseUrl = siteOfPage().api`. Una subclase que da el suyo, `static override baseUrl = '/auth/api'`, llama a la API de otro contexto.
- `Requester.onUnauthorized`: se llama en cada 401, venga de donde venga la petición.
- `Requester.onForbidden`: se llama con el `ApiError` de cada 403.

## ApiError

Una petición fallida: `status`, `message` y el `code` del backend, como `task.not_found`. El status `0` es que no hubo respuesta. Cuando la entrada no era válida (400, code `validation`), `issues` dice qué estaba mal en qué campo, cada uno `{ field, message }`, `field` su camino, como `address.city`.

## fieldErrors

`fieldErrors(error, shown)` dice por qué no se aceptó un formulario, por campo: cada fallo de un `ApiError` en el campo del formulario que lo muestra, según `shown` traduce los campos de la API a los del formulario (`{ 'redirectUris.0': 'redirectUri' }`). Un fallo en un campo que el formulario no muestra, o el mensaje del error cuando no hay fallos, va al formulario entero, `''`.

```ts
// La API lo rechazó con fallos en `name` y en `slug`, que el formulario no muestra.
const errors = fieldErrors(error, { name: 'name' })
// { name: 'Required', '': 'Taken' }
```

## siteOfPage

`siteOfPage()` es dónde está la app y dónde su API, `{ app, api }`, según lo dice el backend en la página, `<meta name="newt:app">` y `<meta name="newt:api">`. Sin ellas, la raíz `''` y `/api`.

## Page

`Page<DTO>` es una página de una lista tal como la responde el backend de newt: `items`, `nextCursor` mientras haya más y, a veces, `total`.
