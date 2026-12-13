import { urlComponent }     from '@newt-js/html'
import { urlLiteral }       from '@newt-js/html'
import type { z }           from 'zod'
// --------------------------------------------------------
import { MalformedBody }    from '../../../../application/http/errors'
import type { HttpRequest } from '../../../../application/http/request'
import type { HttpRoute }   from '../../../../application/http/router/route-options'
import type { RouteAt }     from '../../../../application/http/router/route-options'
import { TO_ROUTE }         from '../../../../application/http/router/route-options'
import type { Actor }       from '../../../../domain/actor/actor'
import { eventStream }      from '../datastar-events/datastar-events'
import { patchSignals }     from '../datastar-events/datastar-events'
import { errorEvents }      from '../form/form'
import { errorsOf }         from '../form/form'
import { fieldsOf }         from '../form/form'
import { currentPage }      from '../page-scope/page-scope'
import type { PageModules } from '../page/page'
import { filled }           from '../pages-setup/pages-setup'
import { setupAt }          from '../pages-setup/pages-setup'
import { takeName }         from '../pages-setup/pages-setup'

/** What an action's run is given beside its input: the modules of its context, who asks, and the request, if any. */
export type ActionProps<Modules = PageModules> = {
  modules: Modules
  actor: Actor | null
  /** The POST it answers: none when it is called on its own, as a test does. */
  request?: HttpRequest
}

/** An action as newt keeps it: its name, its schema and its run. */
export type ActionDefinition = {
  name: string
  input: z.ZodType
  run: (input: unknown, props: ActionProps) => unknown
}

const DEFINITION: unique symbol = Symbol('newt.action')

/**
 * An action: what a button or a form does. Callable on its own, as a test does: it parses what it is given with its
 * schema, then runs. Registered as a POST on the pages' router, `page.post('/archive', ArchiveContactAction)`.
 */
export type Action<S extends z.ZodType = z.ZodType, R = unknown, Modules = PageModules> =
  ((given: z.input<S>, props: ActionProps<Modules>) => Promise<Awaited<R>>) & {
    readonly [DEFINITION]: ActionDefinition
    readonly [TO_ROUTE]: (at: RouteAt) => HttpRoute
  }

export type ActionOptions<S extends z.ZodType, R, Modules> = {
  /** What it takes, the module's own schema: the signals of its form, what its page sent, and its path's params. */
  input: S
  /** What it does: one use case, called with what its schema parsed. */
  run: (input: z.output<S>, props: ActionProps<Modules>) => R
}

/** Its name, the id of its form and the name of its signals: lower case, with hyphens. */
const NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/**
 * An action: a POST that parses with a schema, the module's own, what its form's signals say, what its page sent and
 * the params of its path, and calls one use case with them. `action('create-contact', { input: ContactCreateInput,
 * run: (input, { modules: { contact } }) => contact.create(input) })`. Its name is its form's id and its signals'
 * name, `$createContact.name`: one action's in its context. A page asks for it with `post(action)`.
 *
 * It answers nothing of its own: what it changed is painted again by the regions that listen to the events of its use
 * case, in every page open, the one that sent it too. What is not an event, as a dialog closed, is its form's `done`.
 */
export function action<S extends z.ZodType, R, Modules = PageModules>(name: string, { input, run }: ActionOptions<S, R, Modules>): Action<S, R, Modules> {
  if (!NAME.test(name)) {
    throw new Error(`The action ${name}: an action's name is its form's id, in lower case with hyphens, as create-contact`)
  }
  const definition: ActionDefinition = { name, input, run: run as ActionDefinition['run'] }
  const called = async (given: z.input<S>, props: ActionProps<Modules>): Promise<Awaited<R>> => await run(input.parse(given), props)
  const toRoute = (at: RouteAt): HttpRoute => {
    if (at.method !== 'POST') {
      throw new Error(`The action ${name} is a POST, but it is registered at ${at.method} ${at.path || '/'}: register it with post`)
    }
    takeName(setupAt(at, `The action ${name}`), name, `the action at ${at.path || '/'}`)
    endpoints.set(definition, at.path)
    return request => answerAction(definition, request)
  }
  return Object.assign(called, { [DEFINITION]: definition, [TO_ROUTE]: toRoute })
}

/**
 * An action asked for by its page: its errors, painted in the alerts of its form; done, every alert emptied, and the
 * signals its page takes then. What it changed is painted again by what listens to its use case.
 */
async function answerAction({ name, input, run }: ActionDefinition, request: HttpRequest): Promise<Response> {
  const { modules, actor } = currentPage()!
  const url = new URL(request.url)
  // Its own signals, those of its form; what the page sent with it as it painted it; and its path's params, which
  // nothing else says.
  const sent = { ...ownSignalsOf(await sentSignalsOf(request), signalsNameAt(name)), ...inputOf(url), ...request.params }
  // A <Form> has alerts to paint its errors in, and to empty once it is done; a button has none.
  const fromForm = url.searchParams.has(FORM)
  const formId = formIdAt(name)
  let result: unknown
  try {
    result = await run(input.parse(sent), { modules, actor, request })
  } catch (error) {
    const errors = fromForm ? errorsOf(error) : undefined
    if (errors === undefined) {
      throw error
    }
    return eventStream(...await errorEvents(formId, fieldsOf(input), errors))
  }
  // Imported here: @newt-js/html is a dependency, loaded only as a backend with pages runs.
  const { Html } = await import('@newt-js/html')
  if (result instanceof Response || result instanceof Html) {
    throw new Error(`The action ${name} answers a page of its own: an action answers nothing. What it changed is painted again by the regions that listen to its events; what is not an event, as a dialog closed, is its form's done`)
  }
  return eventStream(...fromForm ? await errorEvents(formId, fieldsOf(input), new Map()) : [], ...doneOf(url))
}

/** The signals Datastar sends with a POST, as JSON in its body: none, with an empty one. */
async function sentSignalsOf(request: Request): Promise<unknown> {
  const sent = await request.text()
  if (sent.trim() === '') {
    return {}
  }
  try {
    return JSON.parse(sent)
  } catch (error) {
    throw new MalformedBody(error)
  }
}

/** An action's own signals among those of the page: those under its name, if they are an object. */
function ownSignalsOf(signals: unknown, name: string): Record<string, unknown> {
  const own = typeof signals === 'object' && signals !== null ? (signals as Record<string, unknown>)[name] : undefined
  return typeof own === 'object' && own !== null && !Array.isArray(own) ? own as Record<string, unknown> : {}
}

/** What the page sent, as its `post` put it in the query, or a region's pins: an object, or a 400. */
export function inputOf(url: URL, name: string = INPUT): Record<string, unknown> {
  const input = url.searchParams.get(name)
  if (input === null) {
    return {}
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(input)
  } catch (error) {
    throw new MalformedBody(error)
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new MalformedBody(new Error('The input of an action is an object'))
  }
  return parsed as Record<string, unknown>
}

/** What the page takes once an action is done, as its `post` put it in the query: a patch of its signals, if any. */
function doneOf(url: URL): string[] {
  const done = url.searchParams.get(DONE)
  if (done === null) {
    return []
  }
  try {
    const signals: unknown = JSON.parse(done)
    if (typeof signals === 'object' && signals !== null && !Array.isArray(signals)) {
      return [patchSignals(signals as Record<string, unknown>)]
    }
  } catch {
    // Not JSON: no patch, as for any other value. The action is done all the same.
  }
  return []
}

/** Any action, whatever its schema, its result and its modules: what newt reads of one. */
export type AnyAction = { readonly [DEFINITION]: ActionDefinition }

/** Whether a value is an action. */
export function isAction(value: unknown): value is AnyAction {
  return typeof value === 'function' && DEFINITION in value
}

/** What newt keeps of an action. */
export function definitionOfAction(action: AnyAction): ActionDefinition {
  return action[DEFINITION]
}

/** Where each action is answered, as it is registered: its whole path, `:params` in it. */
const endpoints = new WeakMap<ActionDefinition, string>()

/** The id of the form of an action: `form-` and its name. */
export function formIdOf(action: AnyAction): string {
  return formIdAt(definitionOfAction(action).name)
}

/** The id of the form of the action with this name: `form-create-contact`. */
export function formIdAt(name: string): string {
  return `form-${name}`
}

/**
 * A value in the query of an expression's `@post('…')`, as JSON: escaped as a URL's, and its `'`, `(`, `)`, `!`, `*` and
 * `~` too, which a URL keeps as they are, and which would end the expression's string, and run what follows.
 */
export function queryValueOf(value: unknown): string {
  return urlComponent(JSON.stringify(value))
}

/** What an action takes, as its schema reads it: the props of a form, a button's input. */
export type InputOf<A> = A extends (given: infer Input, ...rest: never[]) => unknown ? Input : Record<string, unknown>

export type PostOptions<Input = Record<string, unknown>> = {
  /**
   * The values of its path's `:params`: `post(ArchiveContactAction, { params: { contactId: contact.id } })`. Those it
   * is not given are the page's own, as a form of `/contacts/:contactId` has its contact's.
   */
  params?: Record<string, string>
  /** What the page already knows as it paints, sent with the action and not as a signal: `{ input: { kind } }`. */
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
 * What has Datastar call an action, for a `data-on:…` of the page: `@post` of its path, its params filled. It reads
 * its form's signals, those under its name, and what `input` gives.
 * `on('click', post(ArchiveContactAction, { params: { contactId } }))`.
 */
export function post<A extends AnyAction>(action: A, { params, input, done, form = false }: PostOptions<InputOf<A>> = {}): string {
  const path = endpointOfAction(action, params)
  const query = [
    ...form ? [FORM] : [],
    ...input === undefined ? [] : [`${INPUT}=${queryValueOf(input)}`],
    ...done === undefined ? [] : [`${DONE}=${queryValueOf(done)}`],
  ].join('&')
  return `@post(${urlLiteral(`${path}${query === '' ? '' : `?${query}`}`)})`
}

/**
 * The name of an action's signals: those of its form, its name in camelCase. `$createContact.name` is the field `name`
 * of the form of `create-contact`, so two forms of one page never share one.
 */
export function signalsNameOf(action: AnyAction): string {
  return signalsNameAt(definitionOfAction(action).name)
}

/** The name of the signals of the action with this name: `create-contact` is `createContact`. */
export function signalsNameAt(name: string): string {
  return name.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())
}

/** Where an action is answered, its params filled, over the page's own: one registered nowhere stops it. */
export function endpointOfAction(action: AnyAction, params: Record<string, string> = {}): string {
  const { name } = definitionOfAction(action)
  const path = endpoints.get(definitionOfAction(action))
  if (path === undefined) {
    throw new Error(`The action ${name} is asked for, but registered nowhere: register it on its page's routes, as page.post('/${name}', …Action)`)
  }
  return filled(path, { ...currentPage()?.params, ...params }, `The action ${name}`)
}
