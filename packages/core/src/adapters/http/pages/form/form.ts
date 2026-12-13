import type { Child }     from '@newt-js/html'
import type { Html }      from '@newt-js/html'
import { ZodError }       from 'zod'
import type { z }         from 'zod'
// --------------------------------------------------------
import { KnownError }     from '../../../../domain/errors/errors'
import type { AnyAction } from '../action/action'
import type { InputOf }   from '../action/action'
import { formIdOf }       from '../action/action'
import { post }           from '../action/action'
import { signalsNameOf }  from '../action/action'
import { patchElements }  from '../datastar-events/datastar-events'

/** The alert of a form that no field holds: an error of the whole of it, as a rule of its entity. */
export const FORM_ERROR = '_form'

export type FormProps<A extends AnyAction = AnyAction> = {
  /** The action it calls when sent, with its signals: those under its name, `$createContact.name`. */
  action: A
  /** The values of its action's `:params`, over the page's own: `{ contactId }`. */
  params?: Record<string, string>
  /**
   * What its fields start with, and go back to once its action is done: `{ kind: null, name: '' }`. Null is none yet:
   * Datastar has no such signal, until a field or a button sets it.
   */
  initial?: { [Field in keyof InputOf<A>]?: InputOf<A>[Field] | null }
  /** The other signals of the page it sets once its action is done: `{ creating: false }` closes its dialog. */
  done?: Record<string, unknown>
  children?: Child
  /** Datastar's attributes, as a `data-show`: written as they are given. */
  [attribute: `data-${string}`]: unknown
}

/**
 * A form that calls an action, through Datastar and not the browser. Its signals are its own, under its action's name:
 * a field binds `createContact.name`, and the action reads only those. Done, they go back to `initial`. An error of the
 * action is painted where it belongs: each issue in the <FieldError> of its field, any other at the end of the form.
 * It has no look of its own: its fields are the page's.
 */
export async function Form<A extends AnyAction>({ action, params, initial = {}, done = {}, children, ...attributes }: FormProps<A>): Promise<Html> {
  const { jsx } = await import('@newt-js/html/jsx-runtime')
  const name = signalsNameOf(action)
  return jsx('form', {
    ...attributes,
    'id': formIdOf(action),
    // After a colon in kebab-case, which Datastar turns back into its name: HTML would lower one in camelCase.
    [`data-signals:${kebabOf(name)}`]: JSON.stringify(initial),
    'data-on:submit__prevent': post(action, { ...params ? { params } : {}, form: true, done: { [name]: initial, ...done } }),
    'children': [children, FieldError({ name: FORM_ERROR })],
  })
}

/** A name in camelCase, in kebab-case: `createContact` is `create-contact`. */
export function kebabOf(name: string): string {
  return name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
}

export type FieldErrorProps = {
  /** The field whose errors it shows, as its action's schema names it; `_form` for those of the whole form. */
  name: string
  /** Its id, for the `aria-describedby` of the control it speaks of. */
  id?: string
}

/**
 * Where the errors of a field are painted, inside its form: an alert, empty until its action says otherwise. It has no
 * look of its own: a page puts it beside its control, and styles it as the rest of its fields.
 */
export async function FieldError({ name, id }: FieldErrorProps): Promise<Html> {
  const { jsx } = await import('@newt-js/html/jsx-runtime')
  return jsx('p', { 'id': id, 'role': 'alert', 'data-error-for': name, 'children': jsx('span', {}) })
}

/**
 * The kinds of errors of a rule a form says beside its button: what the person may fix, or should know, as a contact
 * another tab archived meanwhile. Not unauthorized, which signs them in again.
 */
const SAID_IN_FORM = new Set(['validation', 'conflict', 'not_found', 'forbidden'])

/** The error an action threw, as messages by field: undefined for one a form does not paint, as a bug. */
export function errorsOf(error: unknown): Map<string, string> | undefined {
  if (error instanceof ZodError) {
    const byField = new Map<string, string>()
    for (const issue of error.issues) {
      const field = issue.path.length === 0 ? FORM_ERROR : issue.path.join('.')
      if (!byField.has(field)) {
        byField.set(field, issue.message)
      }
    }
    return byField
  }
  if (error instanceof KnownError && SAID_IN_FORM.has(error.kind)) {
    return new Map([[FORM_ERROR, error.message]])
  }
  return undefined
}

/** The fields of an action's schema: those whose errors a new answer clears. */
export function fieldsOf(input: z.ZodType): string[] {
  return 'shape' in input && typeof input.shape === 'object' && input.shape !== null ? Object.keys(input.shape) : []
}

/** A value as a CSS string holds it, between double quotes: its `"` and `\` escaped, its line breaks too, as CSS escapes them. */
export function cssString(value: string): string {
  return value.replace(/["\\]/g, '\\$&').replace(/[\r\n\f]/g, char => `\\${char.charCodeAt(0).toString(16)} `)
}

/**
 * The events that paint a form's errors: each message in the alert of its field, and every other alert of the form
 * emptied, so an error fixed goes away. With no errors, every alert emptied.
 */
export async function errorEvents(formId: string, fields: string[], errors: Map<string, string>): Promise<string[]> {
  const { escape } = await import('@newt-js/html')
  return [...new Set([...fields, ...errors.keys(), FORM_ERROR])].map(field => patchElements(
    `<span>${escape(errors.get(field) ?? '')}</span>`,
    { selector: `#${formId} [data-error-for="${cssString(field)}"]`, mode: 'inner' },
  ))
}
