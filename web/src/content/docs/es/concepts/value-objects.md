---
title: Value objects
description: Valores con reglas, como un id o un email, comprobados una vez donde se crean.
sidebar:
  order: 4
---

Un value object es un valor con reglas, como el id de una tarea, un email o una prioridad. Es una clase: sus reglas dicen lo que guarda, las comprueba al crearse, y sus métodos tienen la lógica de ese valor.

Una función que recibe un `TaskId` no puede recibir por error el id de un proyecto ni un string cualquiera. TypeScript lo rechaza, y el valor ya se comprobó donde se creó.

## Un value object

```ts title="src/contexts/tasks/modules/task/attributes/priority.ts"
import { Text }            from '@newt-js/core'
import { z }               from 'zod'
// --------------------------------------------------------
import { InvalidPriority } from '../errors/invalid-priority'

export class Priority extends Text {

  declare private readonly isPriority: true

  static override readonly rules = z.string().trim().min(1).max(100)

  static override invalid(value: unknown): InvalidPriority {
    return new InvalidPriority(String(value))
  }

  isUrgent(): boolean {
    return this.value.startsWith('A')
  }

}
```

```ts
const priority = new Priority(' A-1 ')   // lo comprueba
priority.value                           // 'A-1'
priority.isUrgent()                      // true
priority.equals(new Priority('A-1'))     // true
new Priority('  ')                       // lanza InvalidPriority
```

- `new Priority(text)` comprueba el texto con `rules`, y lanza lo que devuelve `invalid` para cualquier otra cosa.
- `priority.value` es el string, tal como lo dejó `rules` (aquí, sin espacios en los extremos).
- `priority.equals(other)` compara dos: el mismo valor, de la misma clase. Nunca `===`: dos objetos con el mismo valor no son el mismo objeto.
- `declare private readonly isPriority: true` lo hace un tipo propio: para el compilador, un `Priority` no es ningún otro texto, aunque tenga las mismas reglas.

Su lógica vive en la clase, como métodos: escribe `priority.isUrgent()`, no una función en otro sitio que reciba el string.

## Herencia

Un value object es todo lo que es su padre. Extiende el más cercano a lo que guarda, y luego restringe sus reglas o añade tus propios métodos:

| Extiende | Guarda | Trae |
|---|---|---|
| `ValueObject` | Un string, un número o un booleano. | `value`, `equals()` |
| `Text` | Un string. | `length`, `isEmpty()` |
| `Uuid` | Un UUID v7. | `generate()` |
| `Email`, `Key`, `SearchText`, `SecretToken` | Ver [Value objects incluidos](#value-objects-incluidos). | |
| `Day` | Un día, `2026-12-31`. | `today()`, `isBefore()`, `isAfter()`, `addDays()`, `toDate()` |
| `Instant` | Un instante en ISO 8601, en UTC. | `now()`, `isBefore()`, `isAfter()`, `toDate()` |

```ts title="src/contexts/tasks/modules/task/attributes/due-date.ts"
import { Day } from '@newt-js/core'

export class DueDate extends Day {

  declare private readonly isDueDate: true

  isOverdue(): boolean {
    return this.isBefore(Day.today())
  }

}
```

`DueDate.today()` es un `DueDate`, y `dueDate.addDays(7)` también: lo que crea uno lo crea de la clase sobre la que se llama. Una subclase que no define `rules` ni `invalid` se queda con los de su padre.

## Usarlo en un schema

Pon su `schema()` en los campos del módulo. El campo tiene entonces las reglas del value object:

```ts title="src/contexts/tasks/modules/task/task.fields.ts"
export const TaskFields = z.object({
  id: TaskId.schema(),
  name: z.string().trim().min(1).max(100),
  priority: Priority.schema(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
```

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
export type TaskDTO = DTO<typeof TaskFields>
```

La entidad guarda los objetos: `this.data.priority` es un `Priority`, así que la entidad llama a `this.data.priority.isUrgent()`. Su fila, su `toDTO()` y el `payload` de sus eventos son JSON y guardan el valor: `TaskDTO['priority']` es el string, como dice `DTO<typeof TaskFields>`. Un worker recibe otra vez los objetos (`Task_Completed['data']`).

Dentro de un schema, un valor malo falla como cualquier otra comprobación de zod: HTTP responde `400` con el código `validation`. Solo `new Priority(text)` lanza tu propio error.

:::caution
Un campo nuevo en los campos necesita también su columna. Escribe una migración para ella (ver [Base de datos y migraciones](/es/concepts/database/)).
:::

## ValueObject

Todo value object extiende `ValueObject`, a través de `Text`, `Day` u otro.

| Estático | Qué es |
|---|---|
| `rules` | El schema de zod de lo que guarda. Una subclase restringe el de su padre: `static override readonly rules = …`. |
| `invalid(value)` | El error que lanza para lo que `rules` rechaza. Por defecto, `InvalidValue` (código `invalid_value`). |
| `schema()` | El campo de un schema que guarda uno: el objeto en una entidad, el valor en una fila, un DTO o un evento. |

| Miembro | Qué hace |
|---|---|
| `value` | El valor, tal como lo dejó `rules`. |
| `equals(other)` | Si `other` es el mismo valor, de la misma clase. |
| `toJSON()`, `toString()` | El valor, así que `JSON.stringify` y un template string lo dan. |

`plain(value)` convierte cada value object de un valor, a cualquier profundidad, en su valor.

:::tip
Haz que el error sea un `ValidationError` (`newt add value-object` lo hace). Así un valor malo de un cliente se convierte en un `400` con el código de tu error, no en un `500`.
:::

## Ids: Uuid

Cada módulo tiene su propia clase de id:

```ts title="src/contexts/tasks/modules/task/attributes/task-id.ts"
import { Uuid } from '@newt-js/core'

export class TaskId extends Uuid {

  declare private readonly isTaskId: true

}
```

- `TaskId.generate()` devuelve un UUID v7 nuevo, un `TaskId`.
- `new TaskId(text)` rechaza todo lo que no sea un UUID v7, con `InvalidUuid` (código `invalid_uuid`).

Las rutas pasan al caso de uso el texto de la ruta tal como llegó; su schema lo comprueba:

```ts title="src/contexts/tasks/modules/task/task.routes.ts"
router.post('/tasks/:id/complete-task', async request => {
  return Response.json(await tasks.completeTask({ id: request.params.id }))
})
```

El `find({ id: taskId })` de un repositorio acepta el value object tal cual.

:::note
Un módulo que guarda el id de otro módulo, como el `projectId` de una tarea, declara una clase propia para él, `attributes/project-id.ts` con `class ProjectId extends Uuid`. La regla del lint `module-imports` solo le deja importar del otro módulo lo que ofrece su `index.ts`, y eso nunca incluye sus value objects ni sus schemas. No es la clase de `project`, así que a `project` le pasa su valor: `this.deps.project.get(projectId.value)`.
:::

## Value objects incluidos

`@newt-js/core` trae estos. Úsalos tal cual o extiéndelos.

| Value object | Para qué sirve | Error y código |
|---|---|---|
| `Text` | Un string, para extender con tus propias reglas. | `InvalidValue`, `invalid_value` |
| `Uuid` | Un id. El id de cada módulo lo extiende. | `InvalidUuid`, `invalid_uuid` |
| `Email` | Una dirección de email. | `InvalidEmail`, `invalid_email` |
| `Key` | Un nombre corto hecho por un programa. | `InvalidKey`, `invalid_key` |
| `SearchText` | El texto que un usuario escribe en un buscador. | `InvalidSearchText`, `invalid_search_text` |
| `SecretToken` | Un secreto aleatorio, como un token de sesión. | `InvalidSecretToken`, `invalid_secret_token` |
| `Day` | Un día del calendario. | `InvalidValue`, `invalid_value` |
| `Instant` | Un instante. | `InvalidValue`, `invalid_value` |

Sus reglas:

- **`Email`** quita los espacios de los extremos, pasa el texto a minúsculas y comprueba que es un email de 254 caracteres como mucho. `email.domain` es lo que va después de su `@`.
- **`Key`** acepta de 1 a 200 letras, dígitos, `.`, `_`, `:` o `-`. Una subclase lo restringe a tu propio patrón: `class Slug extends Key { static override readonly rules = z.string().regex(/^[a-z0-9-]+$/) }`.
- **`SearchText`** quita los espacios de los extremos y acepta 100 caracteres como mucho. Un texto vacío es válido. Úsalo como `text` de un caso de uso `search(text, page)`.
- **`SecretToken`** son 43 caracteres en base64url. `SecretToken.generate()` crea uno con 32 bytes aleatorios, y `token.hash()` devuelve su SHA-256 en hexadecimal.
- **`Day`** es una fecha, `2026-12-31`; **`Instant`**, una fecha y hora en ISO 8601, `2026-12-31T23:59:59.000Z`.

:::danger
Guarda `token.hash()`, nunca el token. Si no, quien lea tu base de datos podría usar todos los tokens que hay en ella.
:::

## Con el CLI

```sh
newt add value-object tasks/task priority
```

Escribe `attributes/priority.ts`, su error `errors/invalid-priority.ts` (un `ValidationError` con el código `task.invalid_priority`) y un test. Edita sus `rules` para decir qué es una prioridad, y añade su lógica como métodos. Ver [`newt add value-object`](/es/reference/cli/add-value-object/).
