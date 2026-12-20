---
title: Schemas y DTOs
description: Los schemas de zod que dicen qué son los datos de un módulo, los DTO que salen de ellos y los filtros con los que leen los clientes.
sidebar:
  order: 5
---

Un schema es una descripción en [zod](https://zod.dev) de tus datos: sus campos y sus reglas. Un DTO es el objeto plano que un caso de uso recibe o devuelve, y su tipo sale de un schema.

Escribir las reglas una vez, en los campos de la entidad, hace que la entidad, los casos de uso, los endpoints y el cliente estén de acuerdo en qué es una tarea.

## Dos ficheros: campos y contrato

Cada módulo guarda sus schemas en dos ficheros:

| Fichero | Guarda | Quién lo importa |
|---|---|---|
| `<módulo>.fields.ts` | El núcleo: qué es la entidad, `<Tipo>Fields`. | La entidad y sus eventos. |
| `<módulo>.contract.ts` | La frontera: lo que cruza el módulo, su DTO, la entrada de cada caso de uso, su filtro y su orden. | El módulo, sus endpoints, el repositorio e `index.ts`. |

Los campos dicen qué es una tarea:

```ts title="src/contexts/tasks/modules/task/task.fields.ts"
import { z } from 'zod'
import { TaskId } from './attributes/task-id'

export const TaskFields = z.object({
  id: TaskId.schema(),
  name: z.string().trim().min(1).max(100),
  createdAt: z.string(),
  updatedAt: z.string(),
})
```

El contrato dice qué cruza el módulo. En este orden, con una línea en blanco entre grupos y cada schema con su tipo en la línea siguiente:

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
import { defineFilter, type DTO } from '@newt-js/core'
import { z } from 'zod'
import { TaskId } from './attributes/task-id'
import { TaskFields } from './task.fields'

export type TaskDTO = DTO<typeof TaskFields>

export const TaskCreateInput = z.object({
  name: TaskFields.shape.name,
})
export type TaskCreateInput = z.input<typeof TaskCreateInput>

export const TaskCompleteTaskInput = z.object({
  id: TaskFields.shape.id,
})
export type TaskCompleteTaskInput = z.input<typeof TaskCompleteTaskInput>

export const TaskFilter = defineFilter({
  id: { field: 'id', value: TaskId.schema(), ops: ['eq', 'in'] },
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq', 'icontains'] },
}, { sort: ['name', 'createdAt'] })
export type TaskFilter = z.input<typeof TaskFilter.schema>

export type TaskSort = z.input<typeof TaskFilter.sortSchema>
```

Los nombres dicen qué es cada cosa:

| Nombre | Qué es |
|---|---|
| `<Tipo>Fields` | Los campos de la entidad, en `.fields.ts`. |
| `<Tipo>DTO` | La entidad tal como cruza el módulo. |
| `<Tipo><CasoDeUso>Input` | La entrada de un caso de uso: el schema y su tipo se llaman igual. |
| `<Tipo><CasoDeUso>Output` | El resultado de un caso de uso, escrito a mano, cuando no es el DTO de la entidad. |
| `<Tipo>Filter` | El filtro, y el tipo de lo que le envían los clientes. |
| `<Tipo>Sort` | El tipo de un orden. |

La regla del lint `contract-imports` mantiene limpios los dos ficheros. Los campos y el contrato importan solo `zod`, `@newt-js/core` (su raíz), los `attributes/` del propio módulo y los tipos de los DTOs de otros módulos, desde su carpeta: `import type { ProjectDTO } from '../project'`. El contrato importa además sus propios campos. Nunca la entidad, el repositorio ni el módulo, ni el schema de otro módulo como valor: un campo que guarda el id de otro módulo usa un value object del propio módulo (mira [Value objects](/es/concepts/value-objects/)).

Así sale todo de `TaskFields` y del value object del id:

```mermaid
flowchart TD
  V["TaskId.schema()"] --> S[TaskFields]
  V --> F[TaskFilter]
  S -->|shape.name| C[TaskCreateInput]
  S -->|shape.id| K[TaskCompleteTaskInput]
  S -->|DTO| D[TaskDTO]
  S -->|valida sus datos| E[Entidad Task]
  S -->|payload| EV[Eventos]
```

## Los campos de la entidad

`TaskFields` describe una tarea tal como se guarda y se devuelve. La [entidad](/es/concepts/entities/) valida sus datos con él en cada cambio, sus [eventos](/es/concepts/events/) lo usan como schema de su payload, y `toDTO()` devuelve sus campos.

Siempre nombra `id`, `createdAt` y `updatedAt`. Cada campo corresponde a una columna de la tabla del módulo: `createdAt` en los campos es `created_at` en SQL.

:::caution
Añadir un campo a `TaskFields` no añade la columna. Escribe también una migración (ver [Base de datos y migraciones](/es/concepts/database/)).
:::

## Entradas

La entrada de un caso de uso se escribe campo a campo con los campos de la entidad, así las reglas siguen en un solo sitio:

```ts
export const TaskCreateInput = z.object({
  name: TaskFields.shape.name,
})
export const TaskCompleteTaskInput = z.object({
  id: TaskFields.shape.id,
})
```

El caso de uso valida su entrada con él antes que nada:

```ts
const { id } = TaskCompleteTaskInput.parse(input)
```

Si la entrada no pasa, zod lanza un `ZodError`, y HTTP responde `400` con el código `validation` y la lista de problemas (ver [Errores](/es/concepts/errors/)).

La regla del lint `use-case-params` comprueba que cada parámetro con tipo de entrada (`z.input<typeof XInput>`) se valida con ese schema.

## Tipos de DTO: z.input y DTO

Un schema tiene dos tipos: lo que recibe y lo que devuelve como JSON. Son distintos cuando el schema rellena valores por defecto, y donde guarda value objects: al validar, el id se convierte en un `TaskId`, y el DTO guarda su valor.

| Tipo | Es | Úsalo para |
|---|---|---|
| `z.input<typeof S>` | Lo que puede enviar quien llama, antes de validar. | Los parámetros de un caso de uso. |
| `DTO<typeof S>` | Lo que devuelve la validación, como JSON: cada value object, su valor. | Lo que devuelve un caso de uso. |

Con `priority: z.string().default('normal')`, el tipo de entrada tiene `priority?: string` y el de salida `priority: string`. Quien llama puede omitirlo; el caso de uso siempre lo recibe.

Por eso el código generado declara `TaskCreateInput` con `z.input` y `TaskDTO` con `DTO`. La entidad guarda lo que devuelve la validación, con sus value objects; su `toDTO()` devuelve el `DTO`.

Una entidad que referencia otras las enseña en su DTO: `Resolved<DTO<typeof OrderFields>, OrderReferences>` pone `customer` en lugar de `customerId`. Ver [Entidades](/es/concepts/entities/#referencias-a-otros-módulos).

## Filtros

Un filtro dice cómo pueden leer un módulo los clientes: por qué campos, con qué operadores y ordenado por qué. Todo lo demás se rechaza.

```ts
defineFilter(fields, limits?)
```

Cada entrada de `fields` es un nombre que usan los clientes, con:

| Clave | Qué es |
|---|---|
| `field` | El campo de la entidad que lee, como `'projectId'`. |
| `value` | El schema de zod de un valor, como `TaskId.schema()`. |
| `ops` | Los operadores permitidos. |

El nombre y el campo pueden ser distintos: `project: { field: 'projectId', value: ProjectId.schema(), ops: ['eq'] }`.

### Operadores

| Operador | Coincide cuando el valor es |
|---|---|
| `eq` | igual |
| `ne` | distinto |
| `in` | uno de una lista (100 valores como mucho) |
| `gt` / `gte` | mayor / mayor o igual |
| `lt` / `lte` | menor / menor o igual |
| `ieq` | igual, sin distinguir mayúsculas de la A a la Z |
| `icontains` | un texto que lo contiene, sin distinguir mayúsculas de la A a la Z; `%` y `_` son ellos mismos |

### Límites

| Opción | Por defecto | Qué es |
|---|---|---|
| `sort` | ninguno | Los campos por los que se puede ordenar una lista. |
| `maxDepth` | `3` | Cuántos niveles pueden anidarse los grupos `and` y `or`. |
| `maxConditions` | `20` | Cuántas condiciones caben en un filtro. |

### Lo que envían los clientes

Un filtro tiene dos formas. La corta, para igualdad, da valores por nombre. Solo pueden aparecer campos con `eq`:

```json
{ "name": "Write the docs" }
```

La completa es un árbol de condiciones, agrupadas con `and` y `or`. Cada grupo tiene al menos un elemento:

```json
{
  "or": [
    { "field": "name", "op": "ieq", "value": "write the docs" },
    { "field": "id", "op": "in", "value": ["0190f5c2-...", "0190f5c3-..."] }
  ]
}
```

Un orden es una lista de tres campos como mucho, cada uno con una dirección opcional:

```json
[{ "field": "createdAt", "direction": "desc" }, { "field": "name" }]
```

### Lo que te da un filtro

| Miembro | Qué hace |
|---|---|
| `schema` | El schema de zod de un filtro. |
| `sortSchema` | El schema de zod de un orden. |
| `parse(input)` | Comprueba un filtro, o lanza `InvalidFilter`. |
| `parseSort(input)` | Comprueba un orden, o lanza `InvalidSort`. |
| `toCriteria<Row>(filter)` | Comprueba un filtro, como `parse`, y lo convierte en criterios del repositorio. |
| `toOrder<Row>(sort)` | Comprueba un orden, como `parseSort`, y lo convierte en el `orderBy` del repositorio. |
| `fieldOf(name)` | El campo de la entidad que hay detrás de un nombre. |

Los casos de uso generados llaman a `TaskFilter.toCriteria(criteria)` y `TaskFilter.toOrder(sort)`. Un filtro que no pasa lanza `InvalidFilter` (`400`, código `invalid_filter`, con los problemas en `params`), y un orden `InvalidSort` (`400`, código `invalid_sort`). Mira [Repositorios](/es/concepts/repositories/#criterios) para ver qué hacen los criterios.

:::tip
Lista solo los campos y operadores que necesitan los clientes. Un filtro también limita qué consultas tiene que responder tu base de datos.
:::

## Con el CLI

Ningún comando escribe un schema suelto. `newt add module` escribe los dos ficheros: los campos, y el contrato con el DTO, la entrada de creación, el filtro y el orden. `newt add use-case` añade al contrato su entrada, campo a campo, y su tipo, antes del filtro. Ver [`newt add module`](/es/reference/cli/add-module/) y [`newt add use-case`](/es/reference/cli/add-use-case/).
