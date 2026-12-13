/** docs/newt/modules.md: where each thing of a module goes, its entity, use cases, errors, value objects and services. */
export const MODULES_MD = `# Modules: entities, use cases, errors, value objects

A module is one kind of thing in a context. \`bunx newt add module work/note\` writes all of it; this guide is how to
change it. The examples are a \`work\` context with the modules \`workspace\` and \`note\`.

## Where each thing goes

| What | Where |
|---|---|
| A rule about one note, and the change it allows | a method of the entity, \`note.ts\` |
| One thing the app does with notes | a \`@UseCase()\` method of \`Note_Module\`, \`note.module.ts\` |
| What a note is: its fields and their rules | \`note.fields.ts\` |
| What crosses the module: its DTO, the input of each use case, its filter | \`note.contract.ts\` |
| A failure a client must tell apart | \`errors/<error>.ts\`, made with \`newt add error\` |
| A value with its own rules (a title, an email) | \`attributes/<value>.ts\`, made with \`newt add value-object\` |
| Steps several use cases share | \`services/<service>.ts\`, a plain function, made with \`newt add service\` |
| A service outside it talks to (payments, an API) | \`clients/<client>/<client>-client.ts\`, the interface, and its adapters in \`clients/<client>/adapters/<adapter>/\` |
| Settings the module is given | \`<module>-options.ts\` |

A module has only these files, \`index.ts\` (what it offers the others) and its tests; the lint refuses any other.

## The entity

One class per module, in \`<module>.ts\`, which extends \`Entity\`. It is built in two ways:

- \`Note.create(props)\`, for a new one. Use cases call it.
- \`Note.fromDTO(row)\`, from a saved row. Only the repository calls it.

\`create\` gives every field the fields need that the caller does not: \`new Note({ ...props, archivedAt: null }, true)\`.
It always gets \`id\`, \`createdAt\` and \`updatedAt\` from newt.

A change is a method of the entity. It checks its rule, calls \`this.change({ … })\` with the fields it changes,
and tracks its events:

\`\`\`ts
rename({ name }: { name: string }): void {
  if (this.data.archivedAt) {
    throw new NoteArchived()
  }
  this.change({ name })
  this.trackEvent(new Note_Renamed(this.data))
  this.trackEvent(new Note_Updated(this.data))
}
\`\`\`

- A method takes the object it needs written in place, \`{ name: string }\`, never a DTO nor a \`…Props\` type.
  With two fields or more, each goes on a line of its own.
- \`this.data\` is its fields, parsed; only the entity reads it. \`toDTO()\` is what use cases return.
- \`this.change\` parses the whole entity again with its fields and moves \`updatedAt\`; it never takes \`id\`,
  \`createdAt\` or \`updatedAt\`. A field given \`undefined\` stays as it is.
- \`this.change\` returns the fields that changed: what it already is is not one of them. A method that tells
  one event per change reads them, \`if (changed.includes('name')) { … }\`, and tracks \`<Entity>_Updated\` when
  \`changed.length\`.
- A method that calls \`this.change\` tracks \`<Entity>_Updated\` too, besides the event that names what happened.
  Make it once with \`bunx newt add event work/note updated\`.
- \`now()\` from \`@newt-js/core\` is the time: tests move it. Never \`new Date()\`.
- To delete it, a method calls \`this.markAsDeleted()\`; the next \`persist\` deletes the row.
- Events take \`this.data\`, the fields as kept, with the ids of other modules; \`toDTO()\` has them resolved.
- An event needs a change: saving an entity that tracked an event and changed nothing throws \`EventWithoutChange\`.

### Where an entity ends

An entity holds what its rules need at the same instant, and no more. A list that grows with use (a workspace's
notes, a history) or that is read or changed on its own is a module of its own, keeping the other's id. An array
in the entity is for few parts that a rule checks together (an order's lines), with a \`.max()\` in its fields.

## Use cases

Every public method of a module is a use case, marked \`@UseCase()\`. Every other method is \`private\`.
\`newt add use-case work/note archive\` writes one, its input and its test:

\`\`\`ts
@UseCase()
async archive(input: NoteArchiveInput): Promise<NoteDTO> {
  const { id } = NoteArchiveInput.parse(input)
  const [note] = await this.repository.find({ id }, { limit: 1 })
  if (!note) {
    throw new NoteNotFound()
  }
  note.archive()
  await this.repository.persist(note)
  return note.toDTO()
}
\`\`\`

It is always the same: parse the input, read the entity, call its method, \`persist\`, return \`toDTO()\`.
The generated one reads and saves but changes nothing: the line that calls the entity's method is yours to write.
It reads one note by its id; one that acts by another field (every note of a workspace) takes that field in its input,
reads them with \`find\`, and saves them with one \`persist([…])\`.

- A parameter is an input of the module's contract (\`NoteArchiveInput\`), parsed with it first (\`NoteArchiveInput.parse\`);
  or one attribute, as an id, a plain \`string\` or \`number\`. Never \`any\`, \`unknown\` or an object type written in place.
- Its input takes each field from the entity's, one per line: \`z.object({ id: NoteFields.shape.id, name: NoteFields.shape.name })\`,
  in \`note.contract.ts\`, before the filter. Add fields to it there.
- Reads are \`get(id)\`, \`find(criteria, sort?)\`, \`paginate(criteria, page)\`, \`count(criteria)\` and \`search(text, page)\`;
  \`newt add use-case\` refuses those names. Read by another field with \`find\`; count by one with \`count\`, once a value.
  A module made before newt generated \`count\` takes it by hand, after \`paginate\`:

  \`\`\`ts
  @UseCase()
  async count(criteria: NoteFilter): Promise<number> {
    return this.repository.count(NoteFilter.toCriteria(criteria))
  }
  \`\`\`
- One \`persist\` is one transaction. To save several entities of the module together, \`persist([a, b])\`.
- When two saves collide, newt runs the whole use case again. Something it does outside the database (an email, a
  call to an API) runs again too: do that in a worker (see [modules-together.md](modules-together.md)).
- Who calls is \`currentActor()\` (its \`userId\`); it throws in workers and tasks, where nobody is signed in.
- One use case calls another of its module on \`this\`, and of another module on \`this.deps.<module>\`.

## Errors

\`bunx newt add error work/note note-archived --kind conflict\` writes \`errors/note-archived.ts\`:

\`\`\`ts
export class NoteArchived extends ConflictError {

  readonly code = 'note.archived'

  constructor() {
    super('The note is archived')
  }

}
\`\`\`

Throw it where it happens: \`throw new NoteArchived()\`. HTTP answers it with the status of its kind and
\`{ error, code, params? }\`. Clients test \`code\`, never the message.

| \`--kind\` | Class | HTTP | When |
|---|---|---|---|
| \`validation\` | \`ValidationError\` | 400 | the input breaks a rule |
| \`unauthorized\` | \`UnauthorizedError\` | 401 | nobody is signed in |
| \`forbidden\` | \`ForbiddenError\` | 403 | signed in, but may not do this |
| \`not-found\` | \`NotFoundError\` | 404 | what was asked for does not exist |
| \`conflict\` | \`ConflictError\` | 409 | valid, but the current state refuses it |

An input that does not pass its schema answers 400 with code \`validation\` and zod's issues, with nothing to write.
Any other error answers 500 and is logged; its message never reaches the client.
Errors take details as a second argument, \`super('…', { value })\`, typed as \`ValidationError<{ value: string }>\`.

## Value objects

\`bunx newt add value-object work/note title\` writes \`attributes/title.ts\`, its error and its test:

\`\`\`ts
export class Title extends Text {

  declare private readonly isTitle: true

  static override readonly rules = z.string().trim().min(1).max(100)

  static override invalid(value: unknown): InvalidTitle {
    return new InvalidTitle(String(value))
  }

}
\`\`\`

A value object is a class: give it its rules, \`rules\`, and its logic, as methods. It is all its parent is: \`Text\`
(a string), \`Uuid\` (a text), \`Email\`, \`Key\`, \`Day\` (\`isBefore\`, \`addDays\`), \`Instant\`; \`class DueDate extends
Day\` has a day's logic and its own. \`declare private readonly isTitle: true\` makes it a type of its own: a \`Title\` is
no other text to the compiler.

- \`new Title(text)\` checks it and throws its error; \`title.value\` is the string, \`title.equals(other)\` compares two.
  Never \`===\`: two objects of the same value are not the same object.
- The module's fields keep it as \`Title.schema()\`: the entity holds a \`Title\` (\`this.data.title.isLong()\`), and its
  row, its DTO and its events the string. A worker is given the objects again (\`Note_Created['data']\`).

Ids are value objects too, \`class NoteId extends Uuid\`: \`new NoteId(text)\` checks a UUID, \`NoteId.generate()\` makes
one. An id of another module's entity that this module keeps is a value object of this module's own, with the same
name: \`attributes/workspace-id.ts\`, whose \`.value\` it hands to that module. See
[data.md](data.md#ids-of-other-modules).

## Services

\`bunx newt add service work/note word-count\` writes \`services/word-count.ts\`, a plain function the module's use cases
import. Write one when two use cases repeat the same steps; a rule about one note belongs in the entity instead.
`
