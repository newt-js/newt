---
title: "@newt-js/core"
description: Todas las clases, funciones y tipos que exporta @newt-js/core, agrupados por tema.
sidebar:
  order: 1
---

`@newt-js/core` es el framework en sí: las piezas con las que haces tus módulos y los adaptadores que los guardan y los sirven. Vuelve aquí para ver la firma o el valor por defecto exactos de lo que importes de él; cada sección enlaza con la página que explica la idea.

## Puntos de entrada

| Importa de | Qué contiene |
|---|---|
| `@newt-js/core` | El dominio: entidades, value objects, casos de uso, repositorios, filtros, páginas, eventos, errores, actor, scope, reloj, ficheros, emails, módulos, flujos, agentes, observabilidad. |
| `@newt-js/core/application` | Lo que ejecuta el dominio: contextos, dónde guardan sus datos, interfaces de base de datos y outbox, plataforma, logs, worker, tareas programadas, límites de peticiones, módulos de agente, la descripción de una app. |
| `@newt-js/core/application/testing` | Utilidades para tests. Mira la [API de testing](/es/reference/testing/). |
| `@newt-js/core/http` | El router, el servidor, y cómo se ejecutan los contextos. Mira la [API HTTP](/es/reference/http/). |
| `@newt-js/core/database/sqlite` · `/postgres` · `/mysql` · `/memory` | Bases de datos. Mira [Adaptadores](#adaptadores). |
| `@newt-js/core/files/local` · `/s3` · `/memory` | Almacenamiento de ficheros. |
| `@newt-js/core/email/smtp` · `/memory` | Enviar [emails](/es/concepts/email/). |
| `@newt-js/core/cluster/memory` · `/valkey` | Lo que comparten varias instancias. |
| `@newt-js/core/agent/anthropic` · `/claude-code` · `/scripted` | [Agentes](#agentes). |

`zod` 4 es una dependencia peer. `nodemailer` (para `email/smtp`) y `@anthropic-ai/sdk` (para `agent/anthropic`) son dependencias peer opcionales: instálalas solo si usas esos puntos de entrada.

## Entidades

Mira [Entidades](/es/concepts/entities/).

### `Entity<TSchema, TPublic = TSchema, TReferences = {}>`

La clase base de una entidad: datos comprobados por un schema de zod, con un id, una versión y los eventos que registra.

```ts title="src/contexts/tasks/modules/task/task.ts"
export class Task extends Entity<typeof TaskFields> {

  private constructor(input: EntityInput<z.input<typeof TaskFields>>, isNew: boolean) {
    super(TaskFields, input, isNew)
  }

}
```

| Miembro | Tipo | Qué hace |
|---|---|---|
| `constructor(schema, input, isNew, publicSchema?)` | protected | Valida `input` con `schema`. Una entidad nueva recibe un id (UUID v7) si no lo trae, y `createdAt`/`updatedAt` del reloj. Una leída del almacenamiento necesita su `version`. `publicSchema` elige los campos que muestra `toDTO()`. Con `TReferences`, `input` recibe las entidades que referencia (`customer`) y guarda sus ids (`customerId`). |
| `id` | getter | El id de la entidad. |
| `version` | getter | `0` si es nueva; sube en uno con cada guardado. |
| `isNew` | getter | `true` hasta que se guarda por primera vez. |
| `isDeleted` | getter | `true` tras `markAsDeleted()`. |
| `hasPendingChanges` | getter | Es nueva, está marcada para borrar o ha cambiado desde que se leyó. |
| `data` | getter protected | Los campos actuales. |
| `change(partial)` | protected | Cambia los campos que recibe, salvo los `undefined`, y los vuelve a validar. Actualiza `updatedAt` si algo cambió. Devuelve los campos que cambiaron. |
| `markAsDeleted()` | protected | La marca para borrarla en el próximo guardado. |
| `trackEvent(event)` | protected | Guarda un evento para publicarlo al guardar. Un segundo evento con el mismo nombre sustituye al primero. |
| `getChanges()` | método | Los campos cambiados, o `null`. |
| `getPrevious()` | método | Los valores que tenían esos campos al leerla, o `null`. |
| `hasChanged(field)` | método | Si `field` ha cambiado (siempre `true` si es nueva). |
| `toDTO()` | método | Una copia de sus campos, solo los públicos si hay `publicSchema`, con las entidades que referencia en lugar de sus ids. |

Reglas que el constructor comprueba sobre el schema: nombra `createdAt` y `updatedAt`, y no guarda campos desconocidos (`z.looseObject`, `.catchall`, `.passthrough`). Un schema público solo tiene campos del schema.

:::caution
Estas comprobaciones se hacen al construir la primera entidad, no al arrancar. Un schema sin `createdAt` y `updatedAt`, o hecho con `z.looseObject`, falla en el primer `create` o en la primera lectura.
:::

### Tipos

| Export | Firma | Significado |
|---|---|---|
| `EntityInput<T>` | `Omit<T, 'id' \| 'createdAt' \| 'updatedAt'> & { id?, createdAt?, updatedAt?, version? }` | Lo que recibe el constructor de una entidad. |
| `EntitySchema` | `z.ZodObject<{ id, createdAt, updatedAt, … }>` | La forma de un schema de entidad. |

### Errores de entidad

Errores de programación, no respuestas para un cliente. Todos extienden `EntityError extends Error`.

| Clase | Se lanza cuando |
|---|---|
| `InvalidEntity(entity, id, zodError, field?)` | Los datos no pasan el schema. |
| `UnknownEntityField(field, reason?)` | `change()` recibe un campo que el schema no tiene, o `createdAt`/`updatedAt`. |
| `DeletedEntityNotChangeable` | `change()` sobre una entidad marcada para borrar. |
| `EntityAlreadyDeleted` | `markAsDeleted()` dos veces. |
| `NewEntityNotDeletable` | `markAsDeleted()` sobre una entidad que nunca se guardó. |
| `EventWithoutChange(entity, id, events)` | Guardar una entidad que registró eventos pero no cambió nada. |
| `SaveRolledBack(entity, id)` | Volver a guardar una entidad cuyo guardado se deshizo. Léela otra vez. |

## Value objects

Mira [Value objects](/es/concepts/value-objects/).

### `ValueObject<T>`

Un valor del dominio, para extender. Su clase dice lo que guarda, `rules`, y tiene su lógica, como métodos. Una subclase es todo lo que es su padre, y restringe sus reglas o añade las suyas.

```ts
abstract class ValueObject<T extends Primitive> {           // Primitive: string | number | boolean
  static readonly rules: z.ZodType<Primitive, Primitive>
  static invalid(value: unknown): KnownError                // por defecto, InvalidValue (invalid_value)
  static schema(): z.ZodType<InstanceType<this>, …>         // el objeto en una entidad, el valor como JSON
  constructor(value: T)                                     // lo comprueba con rules, o lanza invalid(value)
  readonly value: T
  equals(other: ValueObject<Primitive> | null | undefined): boolean
  toJSON(): T
  toString(): string
}
```

`new X(value)` lanza lo que devuelve `invalid`. `equals` es cierto para el mismo valor de la misma clase; nunca compares con `===`. `declare private readonly isX: true` hace de una clase un tipo propio.

```ts title="src/contexts/tasks/modules/task/attributes/priority.ts"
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

### Value objects incluidos

Cada uno es una clase: úsala tal cual o extiéndela (`class TaskId extends Uuid`, `class DueDate extends Day`, `class Slug extends Key` con sus propias `rules`). Lo que crea uno lo crea de la clase sobre la que se llama: `TaskId.generate()` es un `TaskId`.

| Export | Extiende | Acepta | Miembros propios | Error (`code`) |
|---|---|---|---|---|
| `Text` | `ValueObject` | Cualquier string (una subclase lo restringe). | `length`, `isEmpty()` | `InvalidValue` (`invalid_value`) |
| `Uuid` | `Text` | Un UUID v7. | `static generate()` | `InvalidUuid` (`invalid_uuid`) |
| `Key` | `Text` | De 1 a 200 de `A-Z a-z 0-9 . _ : -` (o las `rules` de una subclase). | — | `InvalidKey` (`invalid_key`) |
| `Email` | `Text` | Un email, sin espacios y en minúsculas, de hasta 254 caracteres. | `domain` | `InvalidEmail` (`invalid_email`) |
| `SearchText` | `Text` | Texto sin espacios a los lados, de hasta 100 caracteres, también vacío. | — | `InvalidSearchText` (`invalid_search_text`) |
| `SecretToken` | `Text` | 43 caracteres base64url. | `static generate()` (32 bytes aleatorios), `hash()` (SHA-256, hex) | `InvalidSecretToken` (`invalid_secret_token`) |
| `Day` | `ValueObject` | Una fecha ISO, `2026-12-31`. | `static today()` (UTC), `isBefore(day)`, `isAfter(day)`, `addDays(days)`, `toDate()` | `InvalidValue` (`invalid_value`) |
| `Instant` | `ValueObject` | Una fecha y hora ISO 8601, `2026-12-31T23:59:59.000Z`. | `static now()`, `isBefore(instant)`, `isAfter(instant)`, `toDate()` | `InvalidValue` (`invalid_value`) |

### `plain(value)`, `Plain<T>`, `DTO<Schema>`

| Export | Qué es |
|---|---|
| `plain(value)` | El valor como JSON: cada value object de dentro, a cualquier profundidad, su `value`. |
| `Plain<T>` | El tipo que devuelve `plain`: cada value object, su valor, marcado con su clase, así que el de un `OrderId` no es el de un `UserId`. |
| `DTO<Schema>` | `Plain<z.output<Schema>>`: lo que son como JSON los objetos de un schema, en una fila, un DTO o un evento. `DTO<typeof TaskFields>`. |

## Casos de uso

Mira [Casos de uso](/es/concepts/use-cases/).

### `@UseCase(options?)`

Un decorador de método. Ejecuta el método con el `UseCaseRunner` del módulo: con el nombre `<módulo>.<método>`, observado y reintentado ante un conflicto de concurrencia.

```ts
@UseCase()
async create(input: TaskCreateInput): Promise<TaskDTO> { … }
```

| Opción (`UseCaseOptions`) | Por defecto | Significado |
|---|---|---|
| `retryOnConflict` | `true` | `false` desactiva los reintentos de toda la llamada. Se reintenta en el caso de uso más externo, así que uno llamado por otro con `false` también impide que el de fuera reintente. |

### `UseCaseRunner`

Ejecuta los casos de uso de un contexto. Lo crea `ContextBase`; rara vez lo construyes tú.

| Opción (`UseCaseRunnerOptions`) | Por defecto | Significado |
|---|---|---|
| `context` | `''` | El nombre del contexto. |
| `observability` | `noObservability` | A quién se informa de cada ejecución. |
| `writeRule` | `'error'` | Un caso de uso que guarda otro módulo fuera de un worker, o dos módulos en una transacción. |
| `guardRule` | `'error'` | Un guardado que leyó tablas pero no protege nada. |
| `clock` | — | El reloj que ven sus casos de uso. |
| `conflictRetries` | `{ times: 3, duplicates: 1, backoffMs: 10 }` | Cuántas veces reintentar ante un conflicto. |
| `inbox` | — | Donde el caso de uso de una reacción anota el evento que recibió, para no ejecutarse dos veces. Lo da `ContextBase`. |
| `flows` | — | Los `Flows` del contexto. Los da `ContextBase`. |

Miembros: `run(name, fn, options?)`, `receive()`, `checkWriteRule()`, `checkOneModulePerTransaction(saved)`, `checkGuardRule(tables)`, `registry`, `context`, `inbox`, `flows`.

### Exports relacionados

| Export | Firma | Significado |
|---|---|---|
| `UseCaseOptions` | `{ retryOnConflict?: boolean }` | Opciones de `@UseCase`. |
| `WriteRule`, `GuardRule` | `'off' \| 'warn' \| 'error'` | Qué pasa si se rompe una regla: nada, un aviso en el log una vez, o un error. |
| `ConflictRetries` | `{ times, duplicates, backoffMs }` | `times`: reintentos en total. `duplicates`: cuántos pueden seguir a un `DuplicateValue`. `backoffMs`: espera base, aleatoria, que crece en cada intento. |
| `DEFAULT_CONFLICT_RETRIES` | `{ times: 3, duplicates: 1, backoffMs: 10 }` | |
| `conflictRetries(given?)` | `(Partial<ConflictRetries>) => ConflictRetries` | Rellena los valores por defecto y los comprueba. |

## Repositorios

Mira [Repositorios, filtros y paginación](/es/concepts/repositories/).

### `Repository<E, Row = RowOf<E>, D = RepositoryDeps>`

Lee y guarda un tipo de entidad en una tabla.

```ts title="src/contexts/tasks/modules/task/task.repository.ts"
export class Task_Repository extends Repository<Task> {

  constructor(base: ContextBase) {
    super(base, 'task', { scope: 'none' })
  }

  protected toEntity(row: ResolvedRow<Task>): Task {
    return Task.fromDTO(row)
  }

}
```

| Miembro | Firma | Qué hace |
|---|---|---|
| `constructor` | `(deps: D, records: Records<Row>, options: RepositoryOptions<Row, ReferencesOf<E>>)` | |
| `toEntity` | `protected abstract (row: ResolvedRow<E, Row>) => E` | Construye la entidad a partir de una fila, con las entidades que referencia su entidad en lugar de sus ids. |
| `toRow` | `protected (entity: E) => NewRow<Row>` | La fila que se inserta. Sobrescríbelo para guardar otras columnas. |
| `toChanges` | `protected (entity: E) => Partial<NewRow<Row>>` | Las columnas que se actualizan. |
| `find` | `(criteria?, options?: ReadOptions<Row>) => Promise<E[]>` | Las entidades que cumplen los criterios. |
| `count` | `(criteria?, { everyScope? }) => Promise<number>` | Cuántas los cumplen. |
| `count` | `(criteria, { by: fields, everyScope? }) => Promise<RowCount[]>` | Cuántas por cada valor de `fields`. |
| `paginate` | `(criteria, page: PageRequest, { newestFirst?, everyScope? }) => Promise<Page<E>>` | Una página, por id, con `total`. |
| `persist` | `(entities: E \| E[], hooks?: SaveHooks) => Promise<void>` | Guarda las entidades nuevas, cambiadas y borradas en una transacción, y luego publica sus eventos. |
| `purge` | `(criteria) => Promise<number>` | Borra las filas que cumplen los criterios, sin entidades. Devuelve cuántas. |

| Opción (`RepositoryOptions`) | Por defecto | Significado |
|---|---|---|
| `scope` | obligatoria | `'none'`, o `{ field, current: () => string }`: cada lectura se filtra por `field = current()`, y guardar fuera de él lanza un error. |
| `softDelete` | `false` | Borrar pone `deletedAt` en vez de quitar la fila; las lecturas se saltan esas filas. |
| `references` | obligatoria cuando su entidad tiene referencias | `Loads<References>`: cómo se carga cada entidad que referencia su entidad. Cada lectura las resuelve, una vez por referencia para todas sus filas. Ver [Referencias a otros módulos](/es/concepts/repositories/#referencias-a-otros-módulos). |

`ReadOptions<Row>` es `{ orderBy?: { field, direction?: 'asc' \| 'desc' }[], limit?: number, everyScope?: boolean }`. `everyScope: true` lee más allá del scope. `RowOf<E>` es la fila en que se guarda una entidad, leída de su esquema: sus campos como JSON y su `version`. `ResolvedRow<E>` es la fila que recibe `toEntity`, con las entidades que referencia su entidad en lugar de sus ids; `ReferencesOf<E>` es lo que referencia una entidad.

`SaveHooks` es `{ before?, after?, guard?, defer? }`. `guard` nombra las claves que se bloquean mientras se guarda (en Postgres y MySQL). `after` necesita un `guard`. `defer` recibe los [flujos](/es/concepts/flows/) del módulo que se ejecutan cuando el guardado confirma, guardados en su transacción: `this.flow(this.countDone, input, { key })`.

### `BaseRepository<E, D>`

La base de `Repository`, para repositorios que no corresponden a una tabla. Da `protected save(entities, write, hooks?)` y `protected saveRows(write, { guard? })`.

### Interfaces de almacenamiento

Lo que ofrece un adaptador de base de datos. Las usas a través de `base.database`.

| Export | Miembros |
|---|---|
| `Records<Row>` | `find(criteria?, options?)`, `count(criteria?)`, `countBy(criteria, fields)`, `insert(row)`, `update(id, version, changes)`, `delete(id, version)`, `deleteMany(criteria)` |
| `Transactions` | `run(fn)`, `save(fn)`, `guard(keys, { waitMs? })`, `afterRollback(fn)` |
| `RepositoryDeps` | `{ transactions, bus: EventPublisher, useCaseRunner? }`. `ContextBase` lo es. |
| `StoredRow` | `{ id: string, version: number }` |
| `NewRow<Row>` | `Omit<Row, 'version'>` |
| `RowCount<Row, K>` | `Pick<Row, K> & { count: number }` |
| `FindOptions<Row>` | `{ orderBy?, limit? }` |
| `RepositoryScope<Row>` | `{ field, current: () => string }` |
| `SaveInProgress` | `{ modules: Set<string>, read: Set<string> }` |
| `GuardOptions` | `{ waitMs?: number }` |

### Errores y utilidades de almacenamiento

| Export | Significado |
|---|---|
| `TextWithNul` | `ValidationError`, code `text_with_nul`: un valor tiene un carácter NUL o un surrogate suelto. |
| `holdsNul(value)` | Si un valor (en profundidad) tiene ese texto. |
| `GuardTimeout` | Un guard esperó `waitMs` por claves que tenía otra transacción. |
| `TransactionSpoiled` | Falló un guardado dentro de la transacción, así que se deshace entera. |

## Filtros y criterios

Mira [Repositorios, filtros y paginación](/es/concepts/repositories/).

### `defineFilter(fields, limits?)`

Declara por qué campos puede filtrar un cliente, con qué operadores, y por qué puede ordenar.

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
export const TaskFilter = defineFilter({
  id: { field: 'id', value: TaskId.schema(), ops: ['eq', 'in'] },
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq'] },
}, { sort: ['name', 'createdAt'] })
```

| Límite (`FilterLimits`) | Por defecto | Significado |
|---|---|---|
| `sort` | `[]` | Campos por los que se puede ordenar una lista (hasta 3 a la vez). |
| `maxDepth` | `3` | Cuántos niveles de grupos `and`/`or` se anidan. |
| `maxConditions` | `20` | Condiciones en un filtro. |

Un `in` admite hasta 100 valores. El filtro acepta dos formas: igualdad simple (`{ name: 'Escribir la doc' }`, para campos con `eq`) o un árbol (`{ field, op, value }`, `{ and: [...] }`, `{ or: [...] }`).

| Miembro de `Filter` | Qué hace |
|---|---|
| `schema` | El schema de zod de un filtro. |
| `sortSchema` | El schema de zod de un orden: `{ field, direction?: 'asc' \| 'desc' }[]`. |
| `parse(input)` | Valida, o lanza `InvalidFilter` (code `invalid_filter`). |
| `parseSort(input)` | Valida, o lanza `InvalidSort` (code `invalid_sort`). |
| `toCriteria(filter)` | Valida como `parse`, y da los `Criteria` que lee un repositorio. |
| `toOrder(sort)` | Valida como `parseSort`, y da el `orderBy` que lee un repositorio (`undefined` sin orden). |
| `fieldOf(name)` | El campo guardado detrás de un campo del filtro. |

Tipos: `Filter`, `FilterField` (`{ field, value: z.ZodType, ops: Operator[] }`), `FilterInput`, `FilterNode`, `FilterEquals`, `FilterLimits`, `FilterIssue` (`{ path, message }`), `Sort<Sortable>`.

### Criterios

Lo que leen los repositorios: un objeto de campos, cada uno un valor (igual a) o una `Condition`, más `and` / `or`.

```ts
await tasks.find({
  name: { ieq: 'escribir la doc' },
  or: [{ id: a }, { id: b }],
})
```

| Operador | Significado |
|---|---|
| `eq`, `ne` | Igual, distinto. |
| `in` | Uno de una lista. |
| `gt`, `gte`, `lt`, `lte` | Mayor / menor que. Nunca se cumple con `null`. |
| `ieq` | Igual, sin distinguir mayúsculas ASCII. |
| `icontains` | Lo contiene, sin distinguir mayúsculas ASCII. |

| Export | Firma |
|---|---|
| `Criteria<Row>` | `{ [campo]?: valor \| Condition } & { and?: Criteria[], or?: Criteria[] }` |
| `Condition<V>` | `{ eq?, ne?, in?, gt?, gte?, lt?, lte?, ieq?, icontains? }` |
| `Operator` | `keyof Condition` |
| `CriteriaNode` | La forma de árbol: `{ kind: 'all' \| 'any', of }` o `{ kind: 'field', field, condition }` |
| `allOf(a, b)` | Ambos criterios. |
| `criteriaTree(criteria?)` | Los criterios como `CriteriaNode`. |
| `matches(row, criteria?)` | Si una fila los cumple, en memoria. |

## Paginación

Mira [Repositorios, filtros y paginación](/es/concepts/repositories/).

| Export | Firma | Significado |
|---|---|---|
| `PageRequest` | `{ size: number, cursor?: string }` | Lo que pide una página. |
| `Page<T>` | `{ items: T[], nextCursor?: string, total?: number }` | Una página. La última no tiene `nextCursor`. |
| `toPage(rows, { size, cursor, total? })` | `=> Page<T>` | Construye una página a partir de `size + 1` filas. |
| `mapPage(page, fn)` | `=> Page<R>` | Transforma los elementos; los resultados `undefined` se descartan. |
| `allPages(read, size = 100)` | `=> Promise<T[]>` | Lee todas las páginas y une los elementos. |
| `ToPageOptions<T>` | `{ size, cursor: (item) => string, total? }` | |

## Eventos

Mira [Eventos y suscripciones](/es/concepts/events/).

### `DomainEvent<Schema>`

La base de una clase de evento, para extenderla. La clase dice su nombre, `static readonly eventName`, y el schema de su payload, `static readonly schema`, que valida lo que recibe y debe devolver lo mismo que recibe (sin transformaciones ni valores por defecto; marcas solo sobre strings y números).

```ts title="src/contexts/tasks/modules/task/events/task-completed.ts"
const TaskCompletedSchema = z.object({ id: TaskFields.shape.id })

export class Task_Completed extends DomainEvent<typeof TaskCompletedSchema> {

  static readonly eventName = 'task.completed'
  static readonly schema = TaskCompletedSchema

}
```

Una instancia tiene `name`, `payload` y `occurredAt` (del reloj).

:::caution
El payload se guarda y se vuelve a validar cuando se ejecuta un job. Un schema con `.transform()` o `.default()` lo cambiaría por el camino, así que `new DomainEventEmitter(bus, EventClass)` no compila con uno así, ni con un payload que no sea JSON, ni con una clase cuyo `schema` no sea el que pasa a `DomainEvent`.
:::

Un payload que no pasa el schema lanza `InvalidEvent`.

### `DomainEventEmitter<C>`

Una clase de evento atada al bus del contexto que la publica. Un módulo ofrece uno por evento, en su campo `events`. `C` es la clase del evento: `DomainEventEmitter<typeof Task_Completed>`.

```ts
readonly events = {
  created: new DomainEventEmitter(this.bus, Task_Created),
  completed: new DomainEventEmitter(this.bus, Task_Completed),
}
```

| Miembro | Qué hace |
|---|---|
| `name` | El nombre del evento. |
| `subscribe(handler, subscription)` | Llama a `handler(payload, meta)` con cada evento. Devuelve una función que cancela la suscripción. |

Lo habitual es suscribirse con `Module.on`; mira [Módulos](#módulos).

### `Subscription`

| Campo | Significado |
|---|---|
| `strategy: 'fire-and-forget'` | Se ejecuta en memoria tras el commit. Se pierde si el proceso se para. |
| `strategy: 'handler'` | Un job en el outbox, la cola de jobs que vive en tu base de datos. Necesita `queue`. |
| `strategy: 'broadcast'` | Se ejecuta en memoria tras el commit, una vez en cada instancia del contexto: al momento en la que publicó, a través de su clúster en las demás. Como mucho una vez: una instancia desconectada del clúster en ese momento no lo ejecuta nunca. |
| `missed()` | De una suscripción broadcast: se llama cuando su instancia puede haberse perdido eventos: al volver a conectar su clúster, o cuando oye un mensaje que no puede leer. |
| `queue` | `<módulo>.<caso de uso>_on_<nombre del evento>` (tipo `HandlerQueue`). Otra forma, o el nombre de otro evento, lanza un error. |
| `attempts` | Intentos antes de que el job quede muerto. Por defecto `5`. |
| `when(payload)` | Solo los eventos para los que devuelve `true`. |

### Tipos

| Export | Firma |
|---|---|
| `EventRecord<T>` | `{ id?, name, payload: T, occurredAt: string, actor?: string \| null }` |
| `PublishedEvent<T>` | `EventRecord<T> & { id: string, actor: string \| null }` |
| `DomainEventClass<T>` | `{ eventName: string, new(payload: T): EventRecord<T> }` |
| `EventMeta` | `{ id: string, name, occurredAt, actor: string \| null, signal?: AbortSignal }` |
| `Json` | Cualquier valor JSON. |
| `EventBus` | `EventPublisher & { subscribe(pattern, handler, subscription?) }`. Un patrón es un nombre o `prefijo.*`. |
| `EventPublisher` | `{ publish(event) }` |
| `EventHandler` | `(event: PublishedEvent, signal?: AbortSignal) => void \| Promise<void>` |
| `EventSource<T>` | Cualquier cosa con `subscribe`, como un emisor. |
| `HandlerQueue` | `` `${string}.${string}_on_${string}` ``: la cola de un handler. |
| `InvalidEvent` | Error: un payload no pasa su schema. |

## Errores

Mira [Errores](/es/concepts/errors/). Qué código HTTP corresponde a cada tipo está en la [API HTTP](/es/reference/http/).

### `KnownError<P>`

La base de todo error que puede ver un cliente.

| Miembro | Significado |
|---|---|
| `kind` | La familia: mira [Tipos que puedes extender](#tipos-que-puedes-extender). |
| `code` | Tu código estable, p. ej. `task.already_done`. |
| `message` | Texto para personas. |
| `params` | Datos para el cliente. Tipados por `P` (`ErrorParams = Record<string, unknown>`). |

```ts title="src/contexts/tasks/modules/task/errors/already-done.ts"
export class AlreadyDone extends ConflictError {

  readonly code = 'task.already_done'

  constructor() {
    super('Already done')
  }

}
```

### Tipos que puedes extender

| Clase | `kind` |
|---|---|
| `ValidationError` | `validation` |
| `NotFoundError` | `not_found` |
| `ConflictError` | `conflict` |
| `ForbiddenError` | `forbidden` |
| `UnauthorizedError` | `unauthorized` |
| `ConcurrencyConflict` | `conflict`. Los casos de uso reintentan con él. |

### Errores ya hechos

| Clase | `kind` | `code` | `params` |
|---|---|---|---|
| `StaleVersion` | `conflict` (concurrencia) | `stale_version` | — |
| `DuplicateValue(fields?)` | `conflict` (concurrencia) | `duplicate_value` | `{ fields }` |
| `ReferenceNotFound(resource, id)` | `validation` | `reference_not_found` | `{ resource, id }` |
| `TooManyRequests(limit, retryAfterMs)` | `too_many_requests` | `too_many_requests` | `{ limit, retryAfterSeconds }` |
| `NoActor` | `unauthorized` | `not_signed_in` | — |
| `UploadTooLarge(maxBytes)` | `too_large` | `upload_too_large` | `{ maxBytes }` |

Los errores de los value objects incluidos, de los filtros y `TextWithNul` también son `ValidationError`.

## Actor

Mira [Actor y scope](/es/concepts/actor-and-scope/).

| Export | Firma | Significado |
|---|---|---|
| `Actor` | `{ userId: string }` | Quién ejecuta un caso de uso. |
| `currentActor()` | `() => Actor` | El actor, o lanza `NoActor`. |
| `findCurrentActor()` | `() => Actor \| undefined` | El actor, si lo hay. |
| `runAsActor(actor, fn)` | `<T>(Actor, () => T) => T` | Ejecuta `fn` como `actor`. |
| `NoActor` | `UnauthorizedError` | No hay nadie con la sesión iniciada. |

## Scope

Mira [Actor y scope](/es/concepts/actor-and-scope/).

| Export | Firma | Significado |
|---|---|---|
| `defineScope<T>(name)` | `=> Scope<T>` | Un valor que acompaña a las llamadas asíncronas, como hace el actor. Un flujo aplazado dentro de él se ejecuta dentro de él. Su nombre es de la aplicación: un segundo scope con el mismo nombre lanza un error. |
| `Scope<T>` | `{ run(value, fn), get(): T \| undefined }` | |

```ts
const workspace = defineScope<string>('workspace')
workspace.run('acme', () => tasks.find())
```

## Reloj

| Export | Firma | Significado |
|---|---|---|
| `Clock` | `{ now(): Date }` | |
| `now()` | `() => Date` | La hora según el reloj del scope, o la del sistema. |
| `systemClock` | `Clock` | La hora real. |

Los tests cambian la hora con `TestClock`; mira la [API de testing](/es/reference/testing/).

## Ficheros

Mira [Ficheros](/es/concepts/files/).

El almacenamiento de un contexto es `base.storage.private` (`PrivateFiles`) y `base.storage.public` (`PublicFiles`), cada uno dentro de una carpeta con el nombre del contexto. Leer uno que no se configuró lanza un error.

### `Files` (los dos tipos)

| Miembro | Firma | Qué hace |
|---|---|---|
| `put` | `(key, body: Blob \| Uint8Array \| string, { contentType }) => Promise<StoredFile>` | Guarda un fichero. |
| `open` | `(key) => Promise<OpenFile \| null>` | El fichero con un `stream`. |
| `stat` | `(key) => Promise<StoredFile \| null>` | `{ size, contentType }`. |
| `delete` | `(key) => Promise<void>` | |
| `uploadUrl` | `(key, { expiresIn, contentType, size, maxBytes? }) => Promise<UploadAddress>` | Una URL y cabeceras a las que sube un cliente. Lanza `UploadTooLarge` si pasa de `maxBytes` (por defecto 1 MiB). |
| `verifyUpload` | `(key, { contentType, maxBytes? }) => Promise<UploadRefusal \| null>` | Comprueba una subida: `'missing'`, `'too_large'`, `'wrong_type'` (por sus primeros bytes), o `null` si está bien. |
| `in` | `(prefix) => Files` | El mismo almacenamiento dentro de una subcarpeta. |

| Solo en | Miembro | Qué hace |
|---|---|---|
| `PrivateFiles` | `signedUrl(key, { expiresIn, contentType, filename?, disposition? })` | Una URL de descarga que caduca. `disposition` es `'attachment'` (por defecto) o `'inline'`. |
| `PublicFiles` | `url(key)` | La URL pública del fichero. |

Las claves son nombres de letras, dígitos, `.`, `_` y `-`, unidos por `/` (cada uno de hasta 128 caracteres, 900 en total).

### Tipos y utilidades

| Export | Significado |
|---|---|
| `StorageOptions` | `{ private?: StorageAdapter, public?: PublicStorageAdapter }`: lo que recibe `ContextBase`. |
| `ContextStorage` | `{ private: PrivateFiles, public: PublicFiles }` |
| `StorageAdapter` | Lo que implementa un adaptador: `put`, `open`, `head`, `stat`, `delete`, `uploadUrl`, `signedUrl`. |
| `PublicStorageAdapter` | `StorageAdapter & { url(key) }` |
| `StoredFile`, `OpenFile`, `PutOptions`, `UploadAddress`, `UploadAddressOptions`, `UploadUrlOptions`, `DownloadUrlOptions`, `UploadRule`, `UploadRefusal` | Las formas que usan `Files` y los adaptadores. |
| `DEFAULT_MAX_UPLOAD_BYTES` | `1048576` (1 MiB). |
| `assertStorageKey(key)` | Lanza un error si `key` no es una clave válida. |
| `mediaType(contentType)` | El tipo sin parámetros, en minúsculas. |
| `matchesType(head, contentType)` | Si los primeros bytes encajan con el tipo. `SNIFF_BYTES` (16) es cuántos lee. |
| `contentDisposition(contentType, disposition?, filename?)` | Una cabecera `Content-Disposition`. Solo las imágenes y los PDF se muestran `inline`. |
| `mayShowInline(contentType)` | Si un tipo se puede mostrar `inline`. |

## Email

Mira [Email](/es/concepts/email/). Un contexto envía con `base.email`.

| Export | Firma | Significado |
|---|---|---|
| `EmailSender` | `{ send(message: EmailMessage): Promise<void> }` | Envía emails. Rechaza cuando no pudo entregar uno, para que el job de un worker lo reintente. |
| `EmailMessage` | `{ to: string \| string[], from?: EmailFrom, subject, text, html?, replyTo? }` | Un email: siempre su texto, y su HTML para quien lo muestre. |
| `EmailFrom` | `{ name?, address? }` | De quién es: lo que se omite es lo del contexto. |

## Módulos

Mira [Contextos y módulos](/es/concepts/contexts-and-modules/).

### `Module`

La clase base de un módulo: un nombre, sus casos de uso, sus workers y sus tareas programadas.

| Miembro | Qué hace |
|---|---|
| `constructor(name, base, deps?)` | Registra el módulo en su contexto. `name` va en camelCase y no empieza por `newt`. `base` es la base del contexto (`ModuleBase`: `{ useCaseRunner, bus }`). `deps` son los otros módulos que usa. |
| `name` | El nombre del módulo. |
| `useCaseRunner` | El runner que usan sus métodos `@UseCase`. |
| `bus` | `protected`. El bus de su contexto: `new DomainEventEmitter(this.bus, Task_Created)`. |
| `addWorker(worker, deps)` | Ejecuta el caso de uso del worker como job cuando ocurre su evento: un evento de otro módulo, nunca uno de los suyos. Lo llama su contexto al abrirse, por cada `Worker` que el módulo guarda en un campo, con las deps que recibió el módulo. Devuelve una función que cancela la suscripción. |
| `addTask(task, schedules)` | Ejecuta el caso de uso de la tarea como job según su cron, con el `base.schedules` del contexto. Lo llama su contexto al abrirse, por cada `Task` que el módulo guarda en un campo. Devuelve una función que cancela la suscripción. |
| `flow(method, input, { key? })` | `protected`. Un `FlowCall` de uno de sus métodos `@Flow()`, para que un guardado lo pase en `defer`. La clave no lleva puntos ni espacios. |

Tu módulo no los llama: guarda cada worker y cada tarea en un campo, que su contexto encuentra.

```ts title="src/contexts/tasks/modules/notification/notification.module.ts"
export class Notification_Module extends Module {

  readonly notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed()
  readonly sendDigestTask = new Notification_SendDigest_Task()

  readonly events
  // ...
```

### `Worker<M, D>`

Lo que un módulo ejecuta con un evento de otro: un caso de uso propio. Una clase de la carpeta `workers/` del módulo, que se llama como su fichero: `notification.notify-assignee.on.task.completed.ts` contiene `Notification_NotifyAssignee_On_Task_Completed`. Su cola se llama como ella, `notification.notifyAssignee_on_task.completed`.

| Miembro | Por defecto | Significado |
|---|---|---|
| `event(deps)` | — | El evento con el que se ejecuta, de un módulo de `deps`. |
| `run(module, payload, meta)` | — | Llama a un caso de uso de `module` con lo que lleva el evento. |
| `attempts` | `5` | Intentos antes de que el job quede muerto. |
| `when(payload)` | — | Solo los eventos para los que devuelve `true`. |

```ts title="src/contexts/tasks/modules/notification/workers/notification.notify-assignee.on.task.completed.ts"
export class Notification_NotifyAssignee_On_Task_Completed extends Worker<Notification_Module, Notification_Deps> {

  event(deps: Notification_Deps) {
    return deps.task.events.completed
  }

  run(notifications: Notification_Module, completed: Task_Completed['data']) {
    return notifications.notifyAssignee({ taskId: completed.id.value })
  }

}
```

### `Task<M>`

Lo que un módulo ejecuta a sus horas: un caso de uso propio, sin entrada. Una clase de la carpeta `tasks/` del módulo, que se llama como su fichero: `notification.send-digest.ts` contiene `Notification_SendDigest_Task`. Su tarea programada se llama `notification.sendDigest`.

| Miembro | Significado |
|---|---|
| `cron` | Cuándo se ejecuta, un cron de cinco campos. |
| `run(module)` | Llama a un caso de uso de `module`. |

```ts title="src/contexts/tasks/modules/notification/tasks/notification.send-digest.ts"
export class Notification_SendDigest_Task extends Task<Notification_Module> {

  readonly cron = '0 8 * * 1'

  run(notifications: Notification_Module) {
    return notifications.sendDigest()
  }

}
```

### Flujos

Mira [Flujos](/es/concepts/flows/).

| Export | Firma | Significado |
|---|---|---|
| `@Flow()` | decorador de método | Convierte un método privado de un módulo, `(step: Step, input: Json) => Promise<void>`, en el flujo `<módulo>.<método>`. El código entre sus pasos hace lo mismo cada vez que se ejecuta (lint `flow-steps`). |
| `Step` | `<T extends Json \| void>(name, fn: () => Promise<T>) => Promise<T>` | Ejecuta `fn` una vez como el caso de uso `<módulo>.<flujo>.<nombre>`, y guarda lo que da: si se ejecuta otra vez, devuelve eso. |
| `FlowCall` | `{ flow, input, key, scopes }` | Lo que da `this.flow(…)` y recibe `defer`: el flujo, su entrada, su clave y los scopes en los que se pidió. |
| `Flows` | `{ register, guardsOf, defer, purge }` | Donde un contexto guarda sus flujos y los ejecuta. Los crea `ContextBase`; rara vez los usas tú. |

El job de un flujo se intenta hasta los `attempts` del worker; si se abandona, el flujo queda `failed` y se ejecuta el siguiente que espera con su clave. Un `AgentModule` aplaza flujos en cada turno respondido sobrescribiendo `protected answered(turn): FlowCall[]`.

### Referencias a otros módulos

| Export | Firma | Significado |
|---|---|---|
| `References` | `{ [<nombre>Id]: DTO, [lista]: References }` | Lo que referencia una entidad, como un tipo normal: `{ customerId: CustomerDTO, lines: { productId: ProductDTO } }`. |
| `Resolved<T, S>` | | Un `T` con cada `<nombre>Id` referenciado cambiado por la entidad que nombra, `<nombre>`: `null` solo donde el id puede faltar. |
| `Loads<S>` | `{ [<nombre>Id]: (ids) => Promise<DTO[]>, [lista]: Loads }` | Cómo se cargan las referencias `S`: el `find({ field: 'id', op: 'in', value: ids })` del otro módulo. |
| `LoadsOf<T>`, `LoadedBy<L>` | | Las cargas que puede recibir un `T`, y las entidades que dan unas cargas: los tipos que lee `resolveReference`. |
| `resolveReference(items, loads)` | `=> Promise<Resolved<T, S>[]>` | Cambia cada `<nombre>Id` de los items, y de las listas que tienen, por la entidad que nombra, cargando cada referencia una vez para toda la lista, 100 ids cada vez. Un id `null` o ausente da `null`; uno que no nombra nada lanza `ReferenceNotFound`. Los repositorios resuelven sus lecturas con él. |
| `referenced(entities, id, name)` | `=> T` | La entidad de `entities` con ese id, o `ReferenceNotFound` nombrándola: cómo un caso de uso toma lo que referencia su entrada de lo que dio el `find` del otro módulo. |

## Agentes

Un agente responde a una conversación con las herramientas que se le dan. De `@newt-js/core`, salvo `AgentModule`, de `@newt-js/core/application`.

| Export | Firma | Significado |
|---|---|---|
| `Agent` | `{ answer(conversation: AgentConversation): Promise<AgentReply> }` | Quien conversa, sea quien sea el que está detrás. |
| `AgentConversation` | `{ guide, messages: AgentMessage[], tools: AgentTool[], signal? }` | Todo lo que recibe para responder una vez: no recuerda nada más. |
| `AgentMessage` | `{ author: string \| null, text }` | Una de las cosas dichas; las del agente no tienen autor. |
| `AgentReply` | `{ text, usage: AgentUsage \| null }` | Lo que responde, y lo que le costó. |
| `AgentUsage` | `{ rounds, ms, inputTokens, cacheReadTokens, cacheWriteTokens, outputTokens }` | |
| `AgentTool` | `{ name, description, input: z.ZodObject, run(input) }` | Lo que puede usar mientras responde. |
| `agentTool({ name, description, input, run })` | `=> AgentTool` | Una herramienta que solo se ejecuta con una entrada que valida su schema. |
| `usedTool(tools, name, input)` | `=> Promise<UsedTool>` | Usa una herramienta por su nombre. Un `KnownError` o un `ZodError` se le cuentan al agente (`isError: true`); cualquier otro error se lanza. |
| `refusalOf(error)` | `=> Record<string, unknown> \| null` | Lo que se le cuenta al agente de un error, o `null` si es nuestro. |
| `NoAgent` | `Agent` | Falla con cualquier cosa que se le pida. |

### `AgentModule<Input, Output>`

Un módulo cuyos turnos guarda newt (en `newt_agent_turn`), encola por clave y toma de uno en uno. Anota el agente, cada herramienta usada y lo que costó.

| Miembro | Qué hace |
|---|---|
| `constructor(name, base, deps, { agent?, longest?, next? })` | protected. `agent`: el de todos los turnos. `longest` (por defecto 1 hora): un turno trabajando más tiempo se da por perdido. `next`: `'answered'` (por defecto) arranca el siguiente turno de una clave en cuanto uno se responde; `'told'` espera a que el módulo llame a `start`. |
| `work(turn, agent)` | protected, abstracto. Lo que hace un turno: devuelve `{ output }` o `{ failure }`. Lo que lanza lo hace fallar como `agent`. |
| `ask(key, input)` | protected. Un turno nuevo para `key` (sin puntos ni espacios), que espera a los anteriores. |
| `retry(id)`, `turn(id)`, `turnsOf(key, page)` | protected. Vuelve a tomar un turno fallido; lee uno; lee los de una clave, el más nuevo primero. |
| `agentOf(turn)` | protected. El agente de un turno: el del módulo, salvo que lo sobrescribas. |
| `answered(turn)` | protected. Los `FlowCall` que difiere en su guardado un turno respondido. Ninguno por defecto. |
| `start({ key })`, `take({ id })` | Sus casos de uso, que ejecutan sus propias reacciones. |
| `events` | `created`, `updated`, `started`, `finished`, con los nombres `<módulo>.turnCreated` y demás (`agentTurnEvents(name)`). |

Un turno es un `AgentTurnDTO<Input, Output>`: `{ id, agent, key, state, input, output, failure, usage, calls, endedAt, createdAt, updatedAt }`, con `state` uno de `'waiting'`, `'working'`, `'answered'`, `'failed'` (`AgentTurnState`). Sus errores son `AgentTurnNotFound`, `AgentTurnAlreadyWorking` y `AgentTurnNotFailed`. También se exportan `AgentTurn`, `AgentTurnSchema`, `AgentTurnEventSchema` y sus tipos.

### Adaptadores de agente

| Importa de | Clase | Se crea con |
|---|---|---|
| `@newt-js/core/agent/anthropic` | `AnthropicAgent` | `new AnthropicAgent({ model, apiKey?, baseURL?, maxTokens?, effort?, request?, rounds?, minutes?, client? })`. `apiKey` es por defecto `ANTHROPIC_API_KEY`; `maxTokens`, 32 000; `rounds`, 50; `minutes`, 20. |
| `@newt-js/core/agent/claude-code` | `ClaudeCodeAgent` | `new ClaudeCodeAgent({ model?, effort?, command?, minutes?, usd? })`: Claude Code sin pantalla (`claude -p`), con la sesión de este ordenador. `minutes` es por defecto 20 y `usd`, 5. |
| `@newt-js/core/agent/scripted` | `ScriptedAgent` | `new ScriptedAgent().next(answer)`: responde como dice cada `ScriptedAnswer`, en orden, y guarda las `conversations` que recibió. Para tests. |

## Observabilidad

Mira [Logs y observabilidad](/es/concepts/logs/).

| Export | Firma | Significado |
|---|---|---|
| `Observability` | `{ useCase(call, run), warn(message, fields) }` | Lo que ve cada ejecución de un caso de uso. |
| `ObservedUseCase` | `{ name, module, context }` | La ejecución observada. |
| `UseCaseAttempt` | `{ retrying(error, attempt) }` | Se le avisa antes de cada reintento. |
| `noObservability` | `Observability` | No ve nada. El valor por defecto. |

## Contextos

Mira [Contextos y módulos](/es/concepts/contexts-and-modules/). De `@newt-js/core/application`.

### `ContextBase`

Lo que comparten todos los módulos de un contexto.

| Opción (`ContextBaseOptions`) | Por defecto | Significado |
|---|---|---|
| `name` | obligatoria | El nombre del contexto. Sin `:`. |
| `platform` | obligatoria | La `Platform`. |
| `database` | obligatoria | La `Database` del contexto. |
| `clock` | `systemClock` | |
| `worker` | mira [Worker](#worker) | Opciones del worker. |
| `writeRule` | `'error'` | Mira [Casos de uso](#casos-de-uso). |
| `guardRule` | `'error'` | Mira [Casos de uso](#casos-de-uso). |
| `conflictRetries` | `{ times: 3, duplicates: 1, backoffMs: 10 }` | |
| `storage` | — | `StorageOptions`. |
| `email` | — | `EmailSender`: lo que envía sus [emails](/es/concepts/email/). Sin él, enviar lanza un error. |
| `site` | `{ app: '/<name>', api: '/<name>/api' }`, en cualquier host | `Site`: dónde responde. Su router está en `site.api`, en `site.host`. Mira [Sitios](/es/reference/http/#sitios). |
| `apps` | `[]` | `ContextApp[]`: sus apps, construidas aparte, cada una `{ path, app }`: `app` es la carpeta donde se construyó, o la dirección de su servidor de desarrollo; `path` es dónde bajo el camino de app de su sitio, `/` para ese mismo camino. Sus páginas saben dónde está. Mira [Servir una app](/es/guides/app/). |
| `files` | `[]` | `ContextFiles[]`: sus carpetas servidas tal cual, cada una `{ path, folder }` bajo el camino de app de su sitio; un camino sin fichero da 404. Mira [Ficheros tal cual](/es/guides/app/#ficheros-tal-cual). |
| `routes` | — | `RouteOptions`: las opciones de todas sus rutas (`cors`, `public`…). Mira [opciones de ruta](/es/reference/http/#opciones-de-ruta). |

Miembros: `name`, `platform`, `clock`, `database`, `transactions`, `useCaseRunner`, `bus` (`ContextBus`), `worker`, `schedules`, `rateLimits`, `storage`, `email`, `site`, `apps`, `files`, `router`, `pages`, `close()`.

`router` es su `HttpRouter`: la base lo hace en el camino de API y el host de su sitio, con sus opciones `routes`, su base de datos (que guarda las respuestas de las rutas idempotentes) y su reloj. Sus módulos registran en él sus rutas, y su contexto le da sus guards.

#### `ContextBase.open`

`static async open(options: ContextBaseOpenOptions): Promise<ContextBase>` abre los datos de un contexto donde diga `place`, su base de datos (aplicando sus migraciones), sus ficheros y, si se pide, lo que envía sus emails, y hace con ellos su base. Su router sirve los ficheros cuando se guardan en disco. Si sus ficheros o su email no se pueden abrir, cierra la base de datos que abrió y lanza un error. Lo llama el `open` de un contexto:

```ts title="src/contexts/work/work.context.ts"
const site = siteOf('work')
const base = await ContextBase.open({
  name: 'work',
  platform,
  place,
  site,
  database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
  storage: localFiles(),
  email: smtpEmail(), // solo si envía emails
})
base.router.authenticateWith(authenticate)
const context = Work_Context.initialize(base)
return context
```

`ContextBaseOpenOptions` son todas las `ContextBaseOptions` menos `database`, `storage` y `email` (así que también `clock`, `worker`, `writeRule`, `guardRule`, `conflictRetries`, `site`, `apps`, `files` y `routes`), más:

| Opción | Tipo | Significado |
|---|---|---|
| `database` | `{ adapter: DatabaseAdapter, migrations: string }` | Su motor (`sqlite()`, `postgres()`…) y la carpeta de sus migraciones. |
| `storage` | `FilesAdapter` | Dónde se guardan sus ficheros (`localFiles()`, `s3Files()`…). |
| `email` | `EmailAdapter \| undefined` | Lo que envía sus emails (`smtpEmail()`), si envía alguno. |
| `place` | `DataPlace` | `'configured'`, donde diga `.env`, o `'memory'`, que se pierde al parar, como quieren los tests. |

Los tests hacen la suya con `new ContextBase`, a través de [`testContext`](/es/reference/testing/).

### `BoundedContext<B = ContextBase>`

La clase base de `<Nombre>_Context`. El contexto construye sus módulos en un `static initialize` y guarda cada uno en un campo: privado, o público cuando lo publica.

| Miembro | Qué hace |
|---|---|
| `constructor(name, base, modules?)` | protected. `modules` son los suyos, cada uno con su nombre (`{ workspace, note }`); uno de otro contexto, o con otro nombre, lanza un error. |
| `name`, `base` | |
| `start()` | Arranca el worker y las tareas programadas. |
| `stopWorker(deadlineMs?)` | Los para; los jobs en marcha tienen hasta `deadlineMs` (por defecto 10 000). |
| `close()` | Cierra la base de datos. |
| `stop()` | `stopWorker()` y luego `close()`. |

`isBoundedContext(value)` dice si un valor es uno.

### `ContextBus`

El `EventBus` del contexto. `publish(event)` mete un job en el outbox por cada handler, en la misma transacción, y ejecuta los handlers fire-and-forget tras el commit. Tras el commit, también, ejecuta los handlers broadcast de esta instancia, y envía cada evento a las demás instancias por el canal del clúster `newt:events:<context>`, los de un mismo commit juntos, en mensajes de hasta 256 KB, o un evento solo si es mayor, cada uno con un id del bus que lo envía; cada una de las demás instancias ejecuta sus handlers broadcast al oírlos, y un bus se salta lo que envió él mismo. Un mensaje que no se puede enviar se escribe en el log: solo lo pierden las demás instancias. `close()` deja de oírlos. `ContextBusParts` es lo que recibe su constructor.

## Dónde guarda un contexto sus datos

De `@newt-js/core/application`. El `open` de un contexto pasa sus adaptadores a [`ContextBase.open`](#contextbaseopen), que los abre.

| Export | Firma | Significado |
|---|---|---|
| `DataPlace` | `'configured' \| 'memory'` | Donde dice el entorno, o en memoria, que se pierde al parar, como quieren los tests. |
| `DatabaseAdapter` | `{ open(context, migrations, place) }` | Cómo abre un contexto su base de datos: `sqlite()`, `postgres()`, `mysql()`, `memoryDatabase()`. |
| `FilesAdapter` | `{ open(context, { router, place }) }` | Cómo abre sus ficheros: `localFiles()`, `s3Files()`, `memoryFiles()`. `FilesRouter` es lo que necesita del router. |
| `EmailAdapter` | `{ open(context, { place }) }` | Cómo abre lo que envía sus emails: `smtpEmail()`, `memoryEmail()`. |

```ts title="src/contexts/work/work.context.ts"
const base = await ContextBase.open({
  name: 'work',
  platform,
  place,
  site,
  database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
  storage: localFiles(),
})
```

## Base de datos y outbox

Mira [Base de datos y migraciones](/es/concepts/database/) y [Jobs y workers](/es/concepts/jobs-and-workers/). De `@newt-js/core/application`.

| Export | Miembros / forma |
|---|---|
| `Database` | `Transactions & { outbox, inTransaction, afterCommit(fn), records(name), close() }` |
| `Outbox` | `add`, `claim`, `renew`, `close`, `retry(id, now)`, `seen`, `purge`, `list(query?)`, `get(id)`, `waiting()`, `depth(now)`, `queues()` |
| `Job` | `{ id, queue, event, status: 'pending' \| 'running' \| 'done' \| 'dead', attempts, runAfter, lockedBy, lockedUntil, lastError, createdAt, updatedAt }` |
| `JobQuery` | `{ status?, after?, limit? }` |
| `JobClosing` | `{ status: 'pending' \| 'done' \| 'dead', lastError, runAfter?, giveBack? }` |
| `JobQueueRegistration` | `{ name, event, attempts }` |
| `QueueDepth` | `{ queue, ready, retrying, running, dead, oldestDueAt }` |

## Plataforma y logs

Mira [Logs y observabilidad](/es/concepts/logs/). De `@newt-js/core/application`.

### `Platform`

Lo que comparten todos los contextos de un proceso.

```ts title="src/index.ts"
const platform = new Platform()
```

| Opción (`PlatformOptions`) | Por defecto | Significado |
|---|---|---|
| `cluster` | `new MemoryCluster()` | Un `Cluster`. |
| `logger` | `new ConsoleLogger()` | Adónde van las líneas de log. |
| `observability` | `noObservability` | |

Miembros: `cluster`, `logger`, `observability`, `useLogger(logger)`, `useObservability(observability)`.

### Logs

| Export | Firma | Significado |
|---|---|---|
| `log` | `{ debug, info, warn, error }(message, fields?)` | Escribe una línea en el logger de la plataforma del scope. |
| `setLogger(logger)` | `(Logger) => void` | El logger de las líneas escritas fuera de cualquier plataforma. |
| `Logger` | `{ write(line: LogLine): void }` | |
| `LogLine` | `{ at, level, message, fields, context: string \| null }` | |
| `LogLevel` | `'debug' \| 'info' \| 'warn' \| 'error'` | |
| `LogFields` | `Record<string, unknown>` | |
| `ConsoleLogger` | `new ConsoleLogger({ debug? })` | Escribe en la consola; se salta `debug` salvo con `debug: true`. |

## Clúster

Mira [Varias instancias](/es/guides/scaling/).

`Cluster` es lo que comparten las instancias de una app: los contadores de límites de peticiones, el aviso de que hay jobs nuevos y los eventos que oyen las suscripciones broadcast. Un mensaje es texto UTF-8, `''` si no se da ninguno. Cada oyente de un canal lo oye como mucho una vez, tal cual se envió; un oyente cuya instancia está desconectada, o aún sin suscribir, cuando se publica no lo oye nunca. `missed` se llama cuando un oyente puede haberse perdido alguno: `ValkeyCluster` lo llama al volver a suscribirse tras caerse su conexión, `MemoryCluster` nunca. Valkey separa las claves por base de datos pero comparte los canales entre ellas: `ValkeyCluster` empieza sus canales por el número de la base de datos de su URL, salvo si es 0, así que apps en bases de datos distintas de un mismo Valkey nunca se oyen.

| Miembro | Firma |
|---|---|
| `count` | `(key) => Promise<number>` |
| `increment` | `(key, by, ttlMs) => Promise<number>` |
| `forget` | `(key) => Promise<void>` |
| `publish` | `(channel, message?) => Promise<void>` |
| `subscribe` | `(channel, listener: (message) => void, missed?: () => void) => () => void` |

## Runtime

De `@newt-js/core/application`.

### Tareas programadas

Mira [Tareas programadas](/es/concepts/schedules/). `base.schedules` es el `Schedules` del contexto.

| Miembro | Firma | Qué hace |
|---|---|---|
| `define` | `(name, cron) => DomainEventEmitter<ScheduleTick>` | Una tarea programada llamada `<módulo>.<nombre>`. La llama el `Module.addTask` del contexto, por cada tarea que guarda un módulo. |
| `start()`, `stop()` | | Los llama `BoundedContext`. |
| `tick()` | `=> Promise<void>` | Mira una vez qué toca. |

```ts
readonly remindOverdueTask = new Task_RemindOverdue_Task() // define task.remindOverdue al abrirse el contexto
```

Un cron tiene cinco campos: minuto, hora, día del mes, mes, día de la semana (0–7; 0 y 7 son domingo). `ScheduleTick` es `{ dueAt: string }`.

### Worker

Mira [Jobs y workers](/es/concepts/jobs-and-workers/). `base.worker` es el `Worker` del contexto.

| Opción (`WorkerOptions`) | Por defecto | Significado |
|---|---|---|
| `concurrency` | `10` | Jobs a la vez. |
| `pollMs` | `5000` | Cada cuánto busca jobs. |
| `leaseMs` | `60000` | Cuánto tiempo retiene un job reclamado antes de que otra instancia pueda cogerlo. |
| `backoffMs` | `10000` | Espera antes del primer reintento; se duplica cada vez. |
| `maxBackoffMs` | `900000` (15 min) | Espera máxima entre reintentos. |
| `keepDoneMs` | `604800000` (7 días) | Cuánto se guardan los jobs terminados. |
| `seenEveryMs` | `60000` | Cada cuánto anota las colas que atiende. |
| `orphansCheckEveryMs` | `seenEveryMs` | Cada cuánto avisa de colas que nadie atiende. |

`WorkerOptionsGiven` es lo mismo con todos los campos opcionales.

| Miembro | Qué hace |
|---|---|
| `register(queue, pattern, handler, attempts = 5, when?)` | Atiende una cola. Lo llama `Module.on`. |
| `registerFlow(name, flow, attempts = 5)` | Atiende los jobs de un flujo, `<módulo>.<flujo>`. Lo llaman los flujos del contexto. |
| `enqueue(event)` | Añade un job por cada cola que encaja. Devuelve las colas. |
| `start()`, `stop(deadlineMs = 10000)`, `wake()`, `idle()` | |
| `runAsWorker(fn)` | Ejecuta `fn` como lo hace el worker. |
| `onFlow(listener)` | Avisa de cada `JobFlow` (`{ queue, kind: 'delivered' \| 'redelivered' \| 'dead', waitMs }`). |
| `state()` | `QueueState[]`: `{ queue, ready, retrying, running, dead, oldestDueAt, lastSeenAt, orphan }`. |
| `dead(after, limit)` | Una `Page<DeadJob>`: `{ id, queue, event, attempts, lastError, createdAt, diedAt }`. |

`ABORTED_GRACE_MS` (1000) es el tiempo que tiene para terminar un job cuya señal se abortó.

### Límites de peticiones

`base.rateLimits` es el `RateLimits` del contexto. El router HTTP también los usa; mira la [API HTTP](/es/reference/http/).

```ts
const creates = base.rateLimits.define('task.create', {
  limit: 30,
  windowMs: 60_000,
})
await creates.take(currentActor().userId)
```

| Export | Miembros |
|---|---|
| `RateLimits` | `define(name, rule)`: el nombre es `<módulo>.<nombre>`, una vez cada uno. `counter`. |
| `RateLimit` | `name`, `rule`, `take(key)` (lanza `TooManyRequests` si se pasa), `forget(key)` |
| `RateLimitRule` | `{ limit: number, windowMs: number }`, ambos enteros desde 1. |
| `RateLimitTake` | `{ allowed, limit, remaining, retryAfterMs }` |

## Descripción

`describeApplication(contexts)` (los contextos o sus `ContextBase`) devuelve una `ApplicationDescription`: cada contexto, módulo, caso de uso, evento, tarea programada, dependencia y suscripción. La leen las herramientas.

| Tipo | Forma |
|---|---|
| `ApplicationDescription` | `{ version: 3, contexts: ContextDescription[] }` |
| `ContextDescription` | `{ name, uses, modules, subscriptions }` |
| `ModuleDescription` | `{ id, context, name, className, useCases, events, deps }` |
| `UseCaseDescription` | `{ id, name, retryOnConflict }` |
| `EventDescription` | `{ id, name, schedule: { cron } \| null }` |
| `ModuleDependency` | `{ name, kind: 'module', target }`, `{ name, kind: 'context', target }`, `{ name, kind: 'events', target: string \| null, events }` o `{ name, kind: 'port', target: null }` |
| `SubscriptionDescription` | `{ event, strategy, queue, handler, attempts, filtered }` |

## Adaptadores

Cada adaptador tiene su propio punto de entrada, así una app solo carga lo que usa.

### Bases de datos

| Importa de | Adaptador (para `ContextBase.open`) | Clase | Se abre con |
|---|---|---|---|
| `@newt-js/core/database/sqlite` | `sqlite()`: el fichero de `<CONTEXT>_DATABASE`, si no `data/databases/<contexto>/<contexto>.sqlite` | `SqliteDatabase` | `await SqliteDatabase.open({ path, migrations?, waitTimeoutMs? })` |
| `@newt-js/core/database/postgres` | `postgres()`: el servidor de `<CONTEXT>_DATABASE_URL` | `PostgresDatabase` | `await PostgresDatabase.open({ url, migrations?, connections?, waitTimeoutMs? })` |
| `@newt-js/core/database/mysql` | `mysql()`: el servidor de `<CONTEXT>_DATABASE_URL` | `MysqlDatabase` | `await MysqlDatabase.open({ url, migrations?, connections?, waitTimeoutMs? })` |
| `@newt-js/core/database/memory` | `memoryDatabase()` | `MemoryDatabase` | `new MemoryDatabase()` |

`<CONTEXT>` es el nombre del contexto en mayúsculas, con `-` como `_`. Con el lugar `'memory'`, todos los adaptadores abren una base de datos en memoria.

| Opción | Por defecto | Significado |
|---|---|---|
| `path` (SQLite) | obligatoria | El fichero. `':memory:'` usa un fichero temporal que se borra en `close()`. |
| `url` (Postgres, MySQL) | obligatoria | La URL de conexión. |
| `migrations` | — | La carpeta con tus migraciones. |
| `connections` | `10` | Tamaño del pool. |
| `waitTimeoutMs` | `30000` | Cuánto espera su turno una transacción o un guard. |

`open()` conecta, aplica las migraciones pendientes (primero las de newt, luego las tuyas) y comprueba que la base de datos guarda el texto como debe. `connect()` solo conecta. Las bases de datos SQL tienen además `migrations` (`up()`, `down()`, `status()` → `{ applied, pending, changed }`) y `query(sql, params?)`. Estos puntos de entrada también exportan `Migrations`, `MigrationStatus`, `TransactionConflict` (un `ConcurrencyConflict`, code `transaction_conflict`), y `SqliteDatabaseOptions` o `SqlServerDatabaseOptions`.

El punto de entrada de memoria exporta también `MemoryOutbox`, `MemoryRecords`, `MemoryTransactions` y su tipo `Staged`.

### Ficheros

| Importa de | Adaptador (para `ContextBase.open`) | Clases | Se abre con |
|---|---|---|---|
| `@newt-js/core/files/local` | `localFiles()`: la carpeta de `<CONTEXT>_FILES`, si no `data/files/<contexto>`, firmada con `FILES_SECRET` | `LocalStorage`, `LocalPublicStorage` | `await LocalStorage.open({ folder, baseUrl, secret, clock? })` |
| `@newt-js/core/files/s3` | `s3Files()`: el bucket de `<CONTEXT>_S3_BUCKET`, con `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` (por defecto `us-east-1`) y `S3_ENDPOINT` | `S3Storage`, `S3PublicStorage` | `await S3Storage.open({ bucket, accessKeyId, secretAccessKey, sessionToken?, region?, endpoint?, virtualHostedStyle? })` |
| `@newt-js/core/files/memory` | `memoryFiles()` | `MemoryStorage`, `MemoryPublicStorage` | `new MemoryStorage()` |
| `@newt-js/core/email/smtp` | `smtpEmail()`: el servidor de `SMTP_URL`, desde `<CONTEXT>_EMAIL_FROM` o `EMAIL_FROM`; a la consola en desarrollo mientras `SMTP_URL` esté vacía | `SmtpEmailSender` | `new SmtpEmailSender({ url, from, timeoutMs? })` |
| `@newt-js/core/email/memory` | `memoryEmail()` | `MemoryEmail` | `new MemoryEmail()` |

Los adaptadores solo dan ficheros privados. Con el lugar `'memory'`, cada uno guarda sus ficheros o emails en memoria. `ConsoleEmail`, de `@newt-js/core/application`, escribe los emails en el log en vez de enviarlos.

| Opción | Significado |
|---|---|
| `folder` (local) | Dónde se guardan los ficheros. |
| `baseUrl` (local) | La URL en la que se sirve su `handler`. |
| `secret` (local) | Firma las URLs. 32 caracteres o más. |
| `clock` (local) | Para la caducidad de las URLs. Por defecto `systemClock`. |
| `bucket`, `accessKeyId`, `secretAccessKey`, `sessionToken`, `region`, `endpoint`, `virtualHostedStyle` (S3) | El bucket y sus credenciales. `open()` comprueba que se llega al bucket. |
| `publicUrl` (solo `S3PublicStorage`) | La URL base de los ficheros públicos. |

`LocalStorage` sirve sus propias URLs firmadas: dirige los `GET` y `PUT` bajo `baseUrl` a `storage.handler(request)`. `localFiles()` lo hace en el router del contexto, en `/files`. `LocalPublicStorage` sirve además los `GET` sin firmar. Se exportan `LocalStorageOptions`, `S3StorageOptions`, `S3PublicStorageOptions` y `SmtpEmailOptions`.

:::danger
Quien tenga el `secret` local puede firmar URLs para leer y escribir cualquier fichero privado. No lo subas al repositorio y usa un valor aleatorio largo.
:::

### Clúster

| Importa de | Clase | Se crea con |
|---|---|---|
| `@newt-js/core/cluster/memory` | `MemoryCluster` | `new MemoryCluster()`, para una sola instancia. |
| `@newt-js/core/cluster/valkey` | `ValkeyCluster` | `new ValkeyCluster(url?, options?)`, con las `RedisOptions` de Bun. Tiene `close()`. |
