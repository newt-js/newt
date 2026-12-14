---
title: newt add task
description: Ejecuta un caso de uso de un módulo según un cron, con su clase de tarea programada y su test.
sidebar:
  order: 9
---

`newt add task` hace que un caso de uso se ejecute a horas fijas, como todos los días a las 9:00. Escribe una tarea programada: el caso de uso que ejecuta, la clase de la tarea con su cron y la línea que la añade al módulo.

## Uso

```sh
newt add task <context>/<module> <use-case> --cron "<cron>" [options]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `context/module` | Un módulo del backend, como `tasks/task` |
| `use-case` | El caso de uso que ejecuta, como `remind-overdue`: nuevo, o uno que no recibe entrada |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--cron <cron>` | obligatoria | Cuándo se ejecuta: cinco campos, en UTC |
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Reglas del cron

Cinco campos separados por espacios. Pon el cron entre comillas para que la shell lo mantenga junto.

:::caution
Los crons van en UTC, no en tu hora local: `0 9 * * *` son las 9:00 UTC.
:::

| Campo | Valores |
|---|---|
| minuto | 0–59 |
| hora | 0–23 |
| día del mes | 1–31 |
| mes | 1–12 |
| día de la semana | 0–7 |

Cada campo acepta `*`, un número, un rango (`8-18`), una lista (`0,30`) y un paso (`*/5`, `0-30/10`). No acepta nombres como `MON` ni `@daily`.

| Cron | Se ejecuta |
|---|---|
| `0 9 * * *` | Todos los días a las 9:00 UTC |
| `*/5 * * * *` | Cada cinco minutos |
| `0,30 8-18 * * 1-5` | Cada media hora de 8:00 a 18:30, de lunes a viernes |

## Qué escribe

```sh
newt add task tasks/task remind-overdue --cron "0 9 * * *"
```

```text
  created  src/contexts/tasks/modules/task/tasks/task.remind-overdue.ts
  updated  src/contexts/tasks/modules/task/task.module.ts
  updated  src/contexts/tasks/modules/task/task.module.test.ts

Next steps:
  write what remindOverdue does, in task.module.ts
  bun test src/contexts/tasks/modules/task
```

```ts title="src/contexts/tasks/modules/task/tasks/task.remind-overdue.ts"
import { Task }              from '@newt-js/core'
// --------------------------------------------------------
import type { Task_Module }  from '../task.module'

export class Task_RemindOverdue_Task extends Task<Task_Module> {

  readonly cron = '0 9 * * *'

  run(tasks: Task_Module) {
    return tasks.remindOverdue()
  }

}
```

```ts title="src/contexts/tasks/modules/task/task.module.ts"
readonly remindOverdueTask = new Task_RemindOverdue_Task()
```

- Se crea `tasks/<module>.<use-case>.ts`, con la clase de la tarea, que se llama como él, y su cron.
- `<module>.module.ts` recibe un caso de uso `remindOverdue` vacío (si no existe) y un campo con la tarea, `remindOverdueTask`, justo antes de `readonly events`, con su import. Su contexto la pone en marcha al abrirse.
- El test comprueba que la tarea programada se define con su cron y que el caso de uso se ejecuta.

## Siguientes pasos

- Escribe lo que hace el caso de uso, en `<module>.module.ts`.
- `bun test src/contexts/<context>/modules/<module>`

## Errores

- **Faltan argumentos o `--cron`**: `newt add task takes the module, the use case it runs and --cron`.
- **Algo que no es un cron**: `'daily' is not a cron: it has five fields, as in "0 3 * * *", every day at 3:00 UTC`, o qué campo está fuera de rango.
- **Un caso de uso que recibe una entrada**: rechazado; una tarea programada no le da ninguna.
- **Un caso de uso que ya tiene otro cron**: rechazado; cambia el cron en `tasks/<module>.<use-case>.ts`.
- **Un miembro del módulo que no es un caso de uso**: rechazado.
- **Un nombre que todo módulo o JavaScript se reserva** (`deps`, `events`…): rechazado.

Consulta [Tareas programadas](/es/concepts/schedules/).
