---
title: API de páginas
description: Lo que exportan @newt-js/core/http, @newt-js/html y @newt-js/ui-basecoat para pintar páginas con Datastar.
sidebar:
  order: 2.5
---

Las páginas se pintan en el servidor con tres paquetes: `@newt-js/core/http` hace páginas, regiones, acciones y guards y los sirve; `@newt-js/html` es el JSX que escribe HTML, y Datastar; `@newt-js/ui-basecoat` es el kit de componentes que componen. Para el modelo, lee [Páginas](/es/concepts/pages/); para construirlas, [Construir páginas](/es/guides/pages/).

```ts
import { action, guard, item, more, page, pagesAt, post, refresh, region } from '@newt-js/core/http'
import { field, Form, FieldError, set, signal }                           from '@newt-js/core/http'
import { pagesTester }                                                    from '@newt-js/core/http/testing'
import { Document, on, onIntersect }                                      from '@newt-js/html'
import { basecoat, dialog, Dialog, Table, Row, Cell }                     from '@newt-js/ui-basecoat'
```

Cada `.tsx` de páginas empieza con `/** @jsxImportSource @newt-js/html */`.

## pagesAt

`pagesAt(folder: string, prefix: string, options?: PagesOptions): Promise<HttpRouter>` hace el router de las páginas de un contexto, en `prefix`, el camino de app de su sitio. En él se registran páginas, regiones y acciones con `get` y `post`, en grupos y detrás de middleware, como cualquier ruta. Dáselo a la base del contexto, `context.base.pages = router`, una vez registradas.

| Opción | Tipo | Para qué |
|---|---|---|
| `ui` | `UiKit` | El kit que componen sus páginas, como `basecoat`: su hoja de estilos primero. |
| `authenticate` | `Authenticator` | Quién pide, tal como lo conoce la API del contexto. Cada página, región, acción y guard se ejecuta como él, y lo recibe como `actor`. |
| `context` | `BoundedContext` | El contexto cuyos módulos recibe cada página, región, acción y guard, publicados o no. |
| `styles` | `string[]` | Más ficheros CSS, después de los del kit y los del `components/ui/` de `folder`. Nada los compila. |

`folder` es la carpeta de las páginas: el CSS de cada componente de su `components/ui/` se sirve después del del kit. Todo el CSS se sirve como un único fichero, en un camino que cambia con lo que dice, así que un navegador lo guarda hasta que cambia. Datastar se sirve bajo el prefijo, en `/_newt/`, en un camino con su versión. Ninguno de los dos pasa por middleware ni por `authenticate`.

Registrar lanza un error, al arrancar el backend:

- Una página o una región registrada con algo distinto de `get`, o una acción con algo distinto de `post`.
- Un router que no hizo `pagesAt`.
- Dos piezas con el mismo nombre en un contexto: dos regiones, dos acciones, o una región y una acción.
- Una región con `on`, en páginas hechas sin `context`.
- Una región con `url` cuyo `signals` no es un `z.object`.

Pintar lanza un error, cuando se pide una página que pinta la pieza, y esa petición responde 500:

- Una región pintada, o una acción enviada, que no registra ninguna ruta de página: el error dice dónde registrarla.
- Un `:param` del camino de una acción que `post` no rellena y que no tiene la página que la envía.

## page

`page<Modules>(paint: (props: PageProps<Modules>) => Painted): Page<Modules>` hace una página, un GET una vez registrada. Pinta su documento entero, o responde una `Response` propia, como una redirección.

| `PageProps` | Tipo | Qué es |
|---|---|---|
| `request` | `HttpRequest` | La petición. |
| `params` | `Record<string, string>` | Los `:params` de su camino. |
| `actor` | `Actor \| null` | Quién pide, si `authenticate` lo dice. |
| `modules` | `Modules` | Los módulos del contexto, por nombre. |
| `stylesheet` | `string \| null` | Dónde está la hoja de estilos, para `<Document>`. |
| `datastar` | `string` | Dónde está Datastar, para `<Document>`. |
| `live` | `string \| null` | Dónde está su stream en vivo, para `<Document>`. |

En su camino con `?newt-live`, una página es su **stream en vivo**: un SSE que su `<Document>` abre al cargar, detrás del mismo middleware, y que sigue abierto mientras lo esté la página. newt envía por él lo que cada evento hace que la página vuelva a pintar, y un comentario cada 5 segundos para que ningún proxy lo cierre.

## region

`region<S, Modules>(name: string, options: RegionOptions<S, Modules>): Region<S>` hace una región: una parte de una página que lee, un GET una vez registrada. Se usa como un componente, `<TaskRowsRegion />`. Su `render` pinta un elemento, `<TableBody>`, y newt le da como id el nombre de la región, `<tbody id="task-rows">`: lo que se sustituye cuando se vuelve a pintar. Un `render` que no pinta ningún elemento, o uno con un `id` propio, lanza un error. `name` va en kebab-case y es único en el contexto.

| Opción | Tipo | Por defecto | Qué es |
|---|---|---|---|
| `signals` | un objeto de zod | ninguno | Lo que necesita del navegador: se parsea con él, que se queda solo con las suyas y rellena sus valores por defecto. Sus claves son las señales de la página, por sus nombres. Las señales que envía Datastar y no parsean responden 400. |
| `render` | `(signals, props: RegionProps<Modules>) => Html \| Promise<Html>` | obligatorio | Lo que pinta. |
| `on` | `string[] \| Record<string, RepaintsOn>` | `[]` | Los eventos con los que se vuelve a pintar. Consulta [En vivo](#en-vivo). |
| `url` | `boolean \| string[]` | `false` | Guarda sus señales, o las nombradas, en la URL de su página como su query. Llegan de ella como texto: su schema acepta strings. Una que no parsea se deja fuera. |

`RegionProps` son `modules`, `actor`, `request` y `params` de su página, y `key`: la clave del único elemento que se le pide pintar solo, tal como la dijo un evento.

Lo que una página le da a una región aparte de sus señales, `<TaskSheetRegion mode="edit" />`, se queda en su elemento: al volver a pintarse, en vivo o con `refresh`, se pide a sí misma con ello.

### refresh

`refresh(region, { append?, input? }): string` es la expresión que vuelve a pedir una región, para un `data-on:…`: `on('input', refresh(TaskRowsRegion), { debounce: '300ms' })`. Datastar envía todas las señales de la página, y pone lo que vuelve donde está el elemento de la región.

| Opción | Qué es |
|---|---|
| `append` | Añade lo que pinta debajo de lo que hay, en vez de volver a pintarlo. |
| `input` | Valores de sus señales solo para esta petición: nunca señales de la página, ni en su URL. |

### more

`more(region, input): attributes` es lo que extiende la última fila de una lista para pedir la página siguiente al entrar en pantalla: `<Row {...more(TaskRowsRegion, { cursor, search })}>`. Lo que llega ocupa su lugar, con una fila como ella al final si hay más. Pon en `input` de qué son las filas, junto al cursor: las filas que llegan cuando eso ya ha cambiado no encuentran su fila, y no se pintan.

### item

`item(key: string, place?: ItemPlace): attributes` marca un elemento de una región, una fila, con su clave: `<Row {...item(task.id)}>`. Una clave son letras, dígitos, `-` y `_`. `place` dice dónde va, pintado solo, en una página que no lo tiene:

| `ItemPlace` | Dónde |
|---|---|
| `'first'` | Arriba. El valor por defecto. |
| `'last'` | Al final, cuando la página tiene todos los elementos. |
| `{ before: key }` | Antes del elemento con esa clave, según los ordena la lista. Si ese aún no está cargado, llega con su página, nunca dos veces. |

## En vivo

`on` lista los eventos con los que se vuelve a pintar una región, tal como los publica un módulo, con `*` para cualquiera: `['task.*']` la vuelve a pintar entera en cada página abierta que la muestra, en cada instancia que comparte el clúster: la región se suscribe con `{ strategy: 'broadcast' }`, ver [el clúster](/es/guides/scaling/#el-clúster). A las regiones se les avisa en el orden en que se registraron.

Como registro, cada patrón recibe un `RepaintsOn`, `(event: PublishedEvent, page: OpenPage) => boolean | string | null | undefined`, al que se pregunta por cada página abierta de las páginas del contexto; una página que no muestra la región ignora lo que se le dice:

| Responde | Esa página vuelve a pintar |
|---|---|
| `true` | La región, entera. |
| un string | Solo el elemento con esa clave, tal como lo marcó `item(key)`. |
| `false`, `null`, `undefined` | Nada. |

`OpenPage` es `{ path, params, actor }`: el camino propio de la página, sus params y quién la tiene abierta. El `payload` de un evento es JSON, en la instancia que lo publicó como en las demás: léelo con un schema.

Cuando `on` no puede decirlo, la región se vuelve a pintar entera: cuando la función lanza un error, como hace el `parse` de un schema con un evento al que no se ajusta, y cuando responde un string que no es una clave. Una página que no tiene ningún otro elemento de la región también la pide entera.

A `on` solo se le pregunta por los eventos que oye su instancia. Cuando la instancia puede haberse perdido alguno, al volver a conectar su clúster o al oír un mensaje que no puede leer, cada región con `on` se vuelve a pintar entera en cada página abierta en ella, y no se pregunta a `on`.

Una región a la que se pide un solo elemento recibe su `key` y pinta ese elemento, si todavía es uno que muestra con las señales de la página, o ninguno. newt lo pone en lugar del que tiene la página, quita ese, o lo añade donde diga su `place`. Pintar otro elemento que el pedido es un error.

## action

`action<S, R, Modules>(name: string, options: ActionOptions<S, R, Modules>): Action<S, R, Modules>` hace una acción: un POST una vez registrada, que parsea su input y llama a un caso de uso. `name` va en kebab-case y es único en el contexto: nombra su formulario, `form-create-task`, y sus señales, `$createTask`.

| Opción | Tipo | Qué es |
|---|---|---|
| `input` | un schema de zod | Lo que recibe. Se parsea de las señales de su formulario, lo que envió `post` y los `:params` de su camino por sus nombres, que ganan. |
| `run` | `(input, props: ActionProps<Modules>) => R` | Lo que hace: un caso de uso. `ActionProps` son `modules`, `actor` y `request`. |

No responde HTML. Enviada por un `<Form>`:

- un input que no parsea responde sus errores por campo, cada uno pintado en el `<FieldError>` de su campo;
- un error del dominio de tipo `validation`, `conflict`, `not_found` o `forbidden` responde como `_form`, pintado al final del formulario;
- una vez hecha, responde las señales de `done`.

Enviada por un botón, `post` sin `form`, sus errores no se pintan: el POST responde un error HTTP, 400 para un input que no parsea. Lo que cambió lo vuelven a pintar las regiones que escuchan los eventos de su caso de uso. Una acción se puede llamar por sí sola, `await CreateTaskAction({ … }, props)`, como hace un test.

### post

`post(action, options?: PostOptions): string` es la expresión que envía una acción, para un `data-on:…`: `on('click', post(CompleteTaskAction))`.

| Opción | Qué es |
|---|---|
| `params` | Los `:params` de su camino. Los que no se dan son los de la propia página. |
| `input` | Lo que la página ya sabe al pintar, enviado con ella y no como señal. |
| `done` | Las señales que toma la página una vez hecha, y solo entonces. |
| `form` | Enviada por un `<Form>`, que pinta sus errores. `<Form>` lo pone. |

## Formularios

`<Form action initial? done? params?>` es un formulario que envía una acción mediante Datastar. Sus señales son suyas, bajo el nombre de su acción: `field(CreateTaskAction, 'name')` ata `createTask.name`. Los atributos de Datastar que se le dan, `data-show`, se escriben tal cual.

| Prop | Qué es |
|---|---|
| `action` | La acción que envía. |
| `initial` | Con qué empiezan sus campos, y a qué vuelven una vez hecha la acción. `null` es ninguno todavía. |
| `done` | Las otras señales de la página que pone una vez hecha: `{ [creating.signal]: false }` cierra un diálogo. |
| `params` | Los `:params` de su acción, por encima de los de la página. |

`<FieldError name>` pinta los errores de un campo, tal como lo nombra el schema de su acción, `_form` para los del formulario entero. El `<Field>` de un kit pinta los suyos; un `<FieldError>` es para un campo sin control propio, como un param del camino.

## Señales

Las señales se nombran a partir del schema de una región o de una acción, así que un nombre que no tiene no compila.

| Función | Da | Ejemplo |
|---|---|---|
| `field(owner, name)` | El camino de una señal, para el `bind` de un control | `field(TaskRowsRegion, 'search')` es `search`; `field(CreateTaskAction, 'name')` es `createTask.name` |
| `signal(owner, name)` | La señal, para una expresión | `signal(CreateTaskAction, 'name')` es `$createTask.name` |
| `set(owner, values)` | La expresión que las pone, cada una como JSON | `set(CreateTaskAction, { priority: 'high' })` es `$createTask.priority = "high"` |

Las señales de una región son las de la página, por sus nombres. Las de una acción son las de su formulario, bajo su nombre en camelCase.

## guard

`guard<Modules>(check: (props: PageProps<Modules>) => Response | undefined | Promise<…>): Middleware` hace un guard de páginas, el middleware de un grupo: `router.group('', { middleware: signedIn })`. Guarda cada página, región y acción del grupo, y sus streams en vivo. No responder nada deja seguir la petición. Una redirección que responde a lo que pide Datastar, una región o una acción, hace en cambio que el navegador vuelva a cargar la página, cuyo guard lo manda adonde toque. Solo funciona en un router que hizo `pagesAt`.

## @newt-js/html

| Export | Qué es |
|---|---|
| `Document` | Una página entera: `<html>`, su head y su body. Props: `lang`, `title`, `stylesheet`, `datastar`, `live`, y sus hijos. |
| `on(event, expression, modifiers?)` | `data-on:<event>` con sus modificadores, para extender: `{...on('input', refresh(Rows), { debounce: '300ms' })}`. Modificadores: `debounce`, `throttle`, `delay`, `once`, `passive`, `capture`, `prevent`, `stop`, `window`, `outside`, `viewtransition`. |
| `onIntersect(expression, { once? })` | `data-on-intersect`: se ejecuta cuando el elemento entra en pantalla, una vez por defecto. |
| `urlLiteral`, `urlComponent` | Una URL dentro de una expresión, escapada: lo que usa newt para `post` y `refresh`. |
| `DATASTAR_VERSION` | La versión de Datastar que sirve newt, fijada. |

## @newt-js/ui-basecoat

El kit que componen las páginas: sin HTML ni estilos propios. Nada fuera de él nombra Basecoat.

| Tipo | Componentes |
|---|---|
| Marco | `Page`, `Card`, `Stack`, `Inline`, `Grid` |
| Texto | `Heading`, `Text`, `VisuallyHidden`, `Badge`, `Time`, `Avatar`, `EmptyState` |
| Controles | `Button`, `Link`, `Input`, `Select`, `Switch`, `Field`, `Tabs` |
| Tablas | `Table`, `TableBody`, `Row`, `Cell` |
| Diálogos | `Dialog`, `dialog(signal)` |

`dialog('creatingTask')` da `{ signal, open, close }`: el nombre de la señal, y las expresiones que lo abren y lo cierran, para `on('click', creatingTask.open)`. `<Dialog of={creatingTask}>` se abre mientras sea cierta. Los controles aceptan `bind`, un camino de `field`.

Lo que le falta al kit se hace una vez en `components/ui/<name>/`, su `.tsx` y su `.css`, que solo lee las variables `--ui-*` del kit.

## pagesTester

`pagesTester(router, { headers? }): PagesTester`, de `@newt-js/core/http/testing`, lee las páginas de un router como lo hace un test.

| Método | Qué hace |
|---|---|
| `open(path)` | El HTML de una página. Cualquier estado que no sea 200 falla, y lo dice. |
| `answer(path, init?)` | Lo que responde una petición, tal cual. |
| `region(region, signals?, { params? })` | Una región pintada sola, como la pide Datastar. |
| `item(region, key, signals?, { present?, params? })` | Un elemento pintado solo, como lo pide una página en vivo: lo que responde, su elemento, dónde va, o nada. |
| `action(action, input, { form?, done?, params? })` | Una acción enviada como la envía su formulario, o como un botón con `form: false`: su `status`, sus `errors` por campo, sus `signals` y sus `events`. |
| `live(path)` | Una página que se mantiene abierta: `repainted(timeoutMs = 1000)` da lo que el siguiente evento le hace volver a pintar, `['task-counts', 'task-rows#<key>']`, y lanza un error si no llega nada a tiempo; `close()` la cierra. |

## Los eventos de Datastar

Para responder a Datastar desde una ruta propia, `@newt-js/core/http` exporta lo que usan las páginas:

| Export | Qué es |
|---|---|
| `patchElements(html, { selector?, mode? })` | Un evento `datastar-patch-elements`. `mode`: `outer`, `inner`, `replace`, `prepend`, `append`, `before`, `after`, `remove`. |
| `patchSignals(signals)` | Un evento `datastar-patch-signals`. |
| `eventStream(...events)` | Una `Response` SSE con esos eventos. |
