/** docs/newt/lint.md: what each of newt's lint rules wants. */
export const LINT_MD = `# newt's lint

\`bun run lint\` runs ESLint with \`@newt-js/lint\`. Every rule is an error, and each message says what to write instead:
read it first. \`bun run lint --fix\` fixes imports, braces and blank lines by itself.

Never turn a rule off for more than one line. One line may be let off only with a reason:
\`// eslint-disable-next-line newt/<rule> -- <why>\`. If a rule fights the change, the change is usually in the wrong
place: the table says where it goes.

## Modules and contexts

| Rule | What it wants |
|---|---|
| \`module-files\` | A module has only its own files: \`<m>.module.ts\`, \`<m>.ts\`, \`<m>.fields.ts\`, \`<m>.contract.ts\`, \`<m>.repository.ts\`, \`<m>.api.ts\` (or a \`<m>.routes.ts\` of routes registered by hand), \`<m>.deps.ts\`, \`index.ts\`, tests, and \`events/\`, \`errors/\`, \`attributes/\`, \`services/\`, \`workers/\`, \`tasks/\`. Event files start with the module's name; a worker's is \`<m>.<use-case>.on.[<context>.]<module>.<event>.ts\`, a task's \`<m>.<use-case>.ts\`, and the class each exports is named after its file. |
| \`module-place\` | A module lives in \`<context>/modules/<module>/\`, with its \`<module>.module.ts\`. |
| \`module-names\` | A module is named after its folder, in camelCase: \`super('workspaceMember', …)\`; its schedules and rate limits are \`workspaceMember.<name>\`. |
| \`module-entity\` | One entity per module, in \`<m>.ts\`. A second one is a module of its own (\`newt add module\`), kept by its id. |
| \`module-imports\` | Of another module, import only what its \`index.ts\` offers, from its folder: \`import type { WorkspaceDTO } from '../workspace'\`, and its errors. Call it through \`this.deps\`. An id of its entity is a value object of this module's own, whose \`.value\` it hands over. Its test may import another's \`<m>.module.ts\`, to build the modules it uses. |
| \`module-index\` | \`index.ts\` only re-exports, name by name: types of \`<m>.module\`, of \`<m>.contract\` (its DTO, inputs, filter and sort) and of \`events/\`, and \`errors/\`. Never its fields, never \`export *\`. |
| \`contract-imports\` | \`<m>.fields.ts\` and \`<m>.contract.ts\` import only \`zod\`, \`@newt-js/core\`, its own \`attributes/\`, and DTO types of other modules from their folder; the contract also its own fields. |
| \`context-imports\` | A context imports only the contexts its \`<context>.context.ts\` uses, never in a cycle. Use \`newt add deps <ctx>/<m> <other context>\`. |
| \`published-modules\` | Of another context, only its \`<context>.context.ts\` and the \`index.ts\` of the modules it publishes: \`newt publish <ctx>/<m>\`. |
| \`module-transactions\` | A module never opens a transaction: one \`persist([…])\` saves several entities together. |
| \`framework-tables\` | Never name a \`newt_…\` table: they are newt's. |

## Use cases

| Rule | What it wants |
|---|---|
| \`use-case-public-methods\` | Every public method of a module is \`@UseCase()\`; the rest are \`private\`. |
| \`use-case-params\` | Parameters are inputs of the module's contract, parsed with them (\`XCreateInput.parse(input)\`), or one plain attribute (\`id: string\`). Never \`any\`, \`unknown\` or an object type written in place: name it in the contract. |
| \`use-case-reads\` | \`get(id)\`, \`find(criteria, sort?)\`, \`paginate(criteria, page)\`, \`count(criteria)\` read by id and criteria; a text search is \`search(text, page)\`. |
| \`use-case-resolved\` | A use case returns the entities of the ids it keeps (\`workspace\`, not \`workspaceId\`): declare them as references (see [data.md](data.md#ids-of-other-modules)). |
| \`use-case-batched\` | Another module is called once for a list, never in a loop or a \`map\`: \`find({ field: 'id', op: 'in', value: ids })\` and \`referenced\`. |
| \`use-case-files\` | \`uploadUrl\` is called from \`uploadStart\`, \`verifyUpload\` from \`uploadConfirm\`, \`signedUrl\` from \`downloadUrl\` (or with a prefix, \`avatarUploadStart\`). |
| \`flow-steps\` | In a \`@Flow()\`, \`this.repository\`, \`this.deps\` and \`this.base\` only inside a step; each step named once with a string; no step inside another. |
| \`worker-one-write\` | A use case a worker runs writes once, and last: send emails before it, save a list with one \`persist([…])\`. A second write is a second worker. |

## Entity, repository, endpoints and workers

| Rule | What it wants |
|---|---|
| \`entity-method-params\` | An entity's methods take the object they need written in place, never a type of the contract (a DTO or an input) nor a \`…Props\` type; with two fields or more, one per line. |
| \`entity-updated\` | A method that calls \`this.change(…)\` also tracks \`<Entity>_Updated\`: \`newt add event <ctx>/<m> updated\`, then \`this.trackEvent(new Note_Updated(this.data))\`. |
| \`repository-public-methods\` | A repository has no public methods: what a module decides is in its use cases and entity. |
| \`route-context\` | An endpoint never starts with its context's name, unless it is its module's plural: the router puts \`/<context>/api\` before it. |
| \`route-parent\` | An endpoint under another module's thing is written on that module's group: \`deps.workspace.api.item.get('/notes', …)\` (or \`api.collection\`), never \`/workspaces/:workspaceId/notes\`. |
| \`route-body-unchecked\` | An endpoint takes its JSON body by its \`body\` schema, and its handler gets it parsed: never \`request.json()\` or \`bodyOf(request)\` by hand. |
| \`route-public-rate-limit\` | A public endpoint that writes, public by itself or by its group, takes \`rateLimit: { limit: rateLimits.define(…), by: 'ip' }\`. |
| \`reaction-own-events\` | A module never runs a worker on its own events: what its save should also do is a flow it defers. |
| \`reaction-queue\` | Run a use case on an event with a worker (\`newt add worker\`), never a \`subscribe\` handler. |

## Style

| Rule | What it wants |
|---|---|
| \`imports-and-exports\` | One name per import line, \`import type\` for types, packages first, then a \`// ---\` line, then local files from the farthest to the nearest, aligned at \`from\`. \`--fix\` does it. |
| \`curly\`, \`brace-style\`, \`padded-blocks\` | Braces on every \`if\` and loop, bodies on their own lines, a blank line inside each class. \`--fix\` does it. |
| \`max-len\` | Lines up to 160 characters, but imports and URLs. Break the line yourself. |
| \`no-floating-promises\`, \`no-misused-promises\` | Every promise is awaited. |
| \`no-disable\` | No comment turns a rule off, but one line naming the rule with \`-- <why>\`. |
`
