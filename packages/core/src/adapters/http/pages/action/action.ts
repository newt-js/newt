import type { z }           from 'zod'
// --------------------------------------------------------
import type { HttpRequest } from '../../../../application/http/request'
import type { Actor }       from '../../../../domain/actor/actor'
import type { PageModules } from '../page/page'

/** What an action's run is given beside its input: the modules of its context, who asks, and the request, if any. */
export type ActionProps<Modules = PageModules> = {
  modules: Modules
  actor: Actor | null
  /** The POST it answers: none when it is called on its own, as a test does. */
  request?: HttpRequest
}

/** An action as newt keeps it: its schema and its run. */
export type ActionDefinition = {
  input: z.ZodType
  run: (input: unknown, props: ActionProps) => unknown
}

const DEFINITION: unique symbol = Symbol('newt.action')

/**
 * An action: what a button or a form does. Callable on its own, as a test does: it parses what it is given with its
 * schema, then runs.
 */
export type Action<S extends z.ZodType = z.ZodType, R = unknown, Modules = PageModules> =
  ((given: z.input<S>, props: ActionProps<Modules>) => Promise<Awaited<R>>) & { readonly [DEFINITION]: ActionDefinition }

/**
 * An action: a POST that parses the page's signals with a schema, the module's own, and calls one use case with them.
 * newt gives it an endpoint, at the path of its file: a page asks for it with `post(action)`.
 * `action(ContactCreateSchema, (input, { modules: { contact } }) => contact.create(input))`.
 *
 * It answers nothing of its own: what it changed is painted again by the regions that listen to the events of its use
 * case, in every page open, the one that sent it too. What is not an event, as a dialog closed, is its form's `done`.
 */
export function action<S extends z.ZodType, R, Modules = PageModules>(input: S, run: (input: z.output<S>, props: ActionProps<Modules>) => R): Action<S, R, Modules> {
  const definition: ActionDefinition = { input, run: run as ActionDefinition['run'] }
  const called = async (given: z.input<S>, props: ActionProps<Modules>): Promise<Awaited<R>> => await run(input.parse(given), props)
  return Object.assign(called, { [DEFINITION]: definition })
}

/** Any action, whatever its schema, its result and its modules: what newt reads of one. */
export type AnyAction = { readonly [DEFINITION]: ActionDefinition }

/** Whether a value a file exports is an action. */
export function isAction(value: unknown): value is AnyAction {
  return typeof value === 'function' && DEFINITION in value
}

/** What newt keeps of an action. */
export function definitionOfAction(action: AnyAction): ActionDefinition {
  return action[DEFINITION]
}

/** Where each action is answered, as pagesAt serves it: under its pages' prefix. */
const endpoints = new WeakMap<ActionDefinition, string>()

/** That pagesAt answers this action at this path. */
export function actionServedAt(definition: ActionDefinition, path: string): void {
  endpoints.set(definition, path)
}

/** The id of the form of an action: from the path of its endpoint, so two forms of one page never share one. */
export function formIdOf(action: AnyAction): string {
  const path = endpoints.get(definitionOfAction(action))
  if (path === undefined) {
    throw new Error('This action has no endpoint: it is answered only when a *.action.ts in the pages\' folder exports it')
  }
  return formIdAt(path)
}

/** The id of the form of the action answered at this path: `form-contacts-create-contact-createContact`. */
export function formIdAt(path: string): string {
  // Only what a CSS selector takes as it is: `[id]`, a folder's param, would make `#form-…` no selector at all.
  return `form-${path.slice(path.indexOf('/_newt/actions/') + '/_newt/actions/'.length).replace(/[^A-Za-z0-9_-]/g, '-')}`
}

/**
 * A value in the query of an expression's `@post('…')`, as JSON: escaped as a URL's, and its `'`, `(`, `)`, `!`, `*` and
 * `~` too, which a URL keeps as they are, and which would end the expression's string, and run what follows.
 */
export function queryValueOf(value: unknown): string {
  return encodeURIComponent(JSON.stringify(value)).replace(/['()!*~]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
}

/** What an action takes, as its schema reads it: the props of a form, a button's input. */
export type InputOf<A> = A extends (given: infer Input, ...rest: never[]) => unknown ? Input : Record<string, unknown>

export type PostOptions<Input = Record<string, unknown>> = {
  /**
   * What the page already knows as it paints, sent with the action and not as a signal: the id of a row's contact.
   * `post(archiveContact, { input: { id: contact.id } })`.
   */
  input?: Partial<Input>
  /** The signals the page takes once the action is done, and only then: a dialog closed, a field emptied. */
  done?: Record<string, unknown>
  /** Sent by a <Form>, whose alerts its errors are painted in: a button has none, and its errors are an answer's. */
  form?: boolean
}

/** The query that carries what the page takes once the action is done. */
export const DONE = 'done'

/** The query that says a <Form> sent the action, so its errors are painted in its alerts. */
export const FORM = 'form'

/** The query that carries what the page sent with the action, as it painted it. */
export const INPUT = 'input'

/**
 * What has Datastar call an action, for a `data-on:…` of the page: `@post` of its endpoint. It reads its form's signals,
 * those under its name, and what `input` gives. `on('click', post(archiveContact, { input: { id } }))`.
 */
export function post<A extends AnyAction>(action: A, { input, done, form = false }: PostOptions<InputOf<A>> = {}): string {
  const path = endpointOf(action)
  const query = [
    ...form ? [FORM] : [],
    ...input === undefined ? [] : [`${INPUT}=${queryValueOf(input)}`],
    ...done === undefined ? [] : [`${DONE}=${queryValueOf(done)}`],
  ].join('&')
  return `@post('${path}${query === '' ? '' : `?${query}`}')`
}

/**
 * The name of an action's signals: those of its form, under the name it is exported with. `$createContact.name` is the
 * field `name` of `createContact`'s form, so two forms of one page never share one.
 */
export function signalsNameOf(action: AnyAction): string {
  return signalsNameAt(endpointOf(action))
}

/** The name of the signals of the action answered at this path: the name it is exported with, its last part. */
export function signalsNameAt(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

/** Where an action is answered, as pagesAt serves it: none, before. */
function endpointOf(action: AnyAction): string {
  const path = endpoints.get(definitionOfAction(action))
  if (path === undefined) {
    throw new Error('This action has no endpoint: it is answered only when a *.action.ts in the pages\' folder exports it')
  }
  return path
}
