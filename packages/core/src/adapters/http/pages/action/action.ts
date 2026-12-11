import type { z }           from 'zod'
// --------------------------------------------------------
import type { Actor }       from '../../../../domain/actor/actor'
import type { HttpRequest } from '../../request/http-request'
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
  return `form-${path.slice(path.indexOf('/_newt/actions/') + '/_newt/actions/'.length).replaceAll('/', '-')}`
}

export type PostOptions = {
  /** The signals the page takes once the action is done, and only then: a dialog closed, a field emptied. */
  done?: Record<string, unknown>
  /** Sent by a <Form>, whose alerts its errors are painted in: a button has none, and its errors are an answer's. */
  form?: boolean
}

/** The query that carries what the page takes once the action is done. */
export const DONE = 'done'

/** The query that says a <Form> sent the action, so its errors are painted in its alerts. */
export const FORM = 'form'

/**
 * What has Datastar call an action, for a `data-on:…` of the page: `@post` of its endpoint, with the page's signals as
 * its body. `on('click', post(archiveContact))`.
 */
export function post(action: AnyAction, { done, form = false }: PostOptions = {}): string {
  const path = endpoints.get(definitionOfAction(action))
  if (path === undefined) {
    throw new Error('This action has no endpoint: it is answered only when a *.action.ts in the pages\' folder exports it')
  }
  const query = [...form ? [FORM] : [], ...done === undefined ? [] : [`${DONE}=${encodeURIComponent(JSON.stringify(done))}`]].join('&')
  return `@post('${path}${query === '' ? '' : `?${query}`}')`
}
