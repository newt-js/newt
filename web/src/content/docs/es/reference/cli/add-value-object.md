---
title: newt add value-object
description: Añade un value object a un módulo, con el error que lanza y su test.
sidebar:
  order: 11
---

`newt add value-object` añade un valor con reglas, como la prioridad de una tarea: un texto que se comprueba y se limpia cada vez que llega uno. Escribe el value object, el error que lanza con un valor incorrecto y un test.

## Uso

```sh
newt add value-object <context>/<module> <value-object> [options]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `context/module` | Un módulo del backend, como `tasks/task` |
| `value-object` | El nombre del valor, como `priority` o `postal-code` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Reglas del nombre

- Letras minúsculas y dígitos, palabras unidas por `-`, empezando por una letra.
- No `<module>-id`: cada módulo ya tiene su id (`TaskId`).
- `<otro-módulo>-id`, el id de otro módulo de su contexto, escribe ese id en su lugar: mira [El id de otro módulo](#el-id-de-otro-módulo).

## Qué escribe

```sh
newt add value-object tasks/task priority
```

```text
  created  src/contexts/tasks/modules/task/value-objects/priority.ts
  created  src/contexts/tasks/modules/task/value-objects/priority.test.ts
  created  src/contexts/tasks/modules/task/errors/invalid-priority.ts

Next steps:
  give it its rules, z.string().trim().min(1).max(100) in priority.ts, and its logic, as methods
  use it in the module's schema, Priority.schema(), and where a value comes in, new Priority(text)
```

```ts title="src/contexts/tasks/modules/task/value-objects/priority.ts"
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

}
```

El error es un `ValidationError` (HTTP 400) con el código `<module>.invalid_<nombre>`.

### El id de otro módulo

Cuando el nombre es el id de otro módulo del contexto, como `project-id` en `tasks/task`, newt escribe solo ese id, para que el módulo lo guarde en su schema:

```sh
newt add value-object tasks/task project-id
```

```text
  created  src/contexts/tasks/modules/task/value-objects/project-id.ts

Next steps:
  keep it in the module's schema, ProjectId.schema(), and give its value, .value, to the use cases of project
```

```ts title="src/contexts/tasks/modules/task/value-objects/project-id.ts"
import { Uuid } from '@newt-js/core'

export class ProjectId extends Uuid {

  declare private readonly isProjectId: true

}
```

## Siguientes pasos

- Dale sus reglas, en lugar de `z.string().trim().min(1).max(100)`, y su lógica, como métodos.
- Usa `Priority.schema()` en el schema del módulo, y `new Priority(text)` donde llega un valor.

## Errores

- **Faltan argumentos**: `newt add value-object takes the module and the value object, as in newt add value-object sales/order sku`.
- **`<module>-id`**: `TaskId is there already: every module has its id`.
- **Existen algunos de sus tres ficheros, pero no todos**: rechazado; un value object son sus ficheros juntos. Ponle otro nombre o quítalos.
- **Un contexto o módulo que no existe**: rechazado, indicando el comando que lo añade.

Consulta [Value objects](/es/concepts/value-objects/).
