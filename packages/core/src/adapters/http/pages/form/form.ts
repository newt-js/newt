import type { Child }     from '@newt-js/html'
import type { Html }      from '@newt-js/html'
import { ZodError }       from 'zod'
import type { z }         from 'zod'
// --------------------------------------------------------
import { KnownError }     from '../../../../domain/errors/known-error/known-error'
import type { AnyAction } from '../action/action'
import { formIdOf }       from '../action/action'
import { post }           from '../action/action'
import { patchElements }  from '../datastar-events/datastar-events'

/** The alert of a form that no field holds: an error of the whole of it, as a rule of its entity. */
export const FORM_ERROR = '_form'

export type FormProps = {
  /** The action it calls when sent, with the page's signals. */
  action: AnyAction
  /** The signals the page takes once its action is done: `{ creating: false, name: '' }` closes a dialog, empties a field. */
  done?: Record<string, unknown>
  class?: string
  children?: Child
  /** Datastar's attributes, as its `data-signals` with what the form starts with: written as they are given. */
  [attribute: `data-${string}`]: unknown
}

/**
 * A form that calls an action, through Datastar and not the browser: what its fields bind is sent as signals. An error
 * of the action is painted where it belongs: each issue in the <FieldError> of its field, and any other at the end of
 * the form. It has no look of its own: its class, and its fields, are the page's.
 */
export async function Form({ action, done, children, ...attributes }: FormProps): Promise<Html> {
  const { jsx } = await import('@newt-js/html/jsx-runtime')
  return jsx('form', {
    ...attributes,
    'id': formIdOf(action),
    'data-on:submit__prevent': post(action, done === undefined ? { form: true } : { form: true, done }),
    'children': [children, FieldError({ name: FORM_ERROR })],
  })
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
  if (error instanceof KnownError && error.kind === 'validation') {
    return new Map([[FORM_ERROR, error.message]])
  }
  return undefined
}

/** The fields of an action's schema: those whose errors a new answer clears. */
export function fieldsOf(input: z.ZodType): string[] {
  return 'shape' in input && typeof input.shape === 'object' && input.shape !== null ? Object.keys(input.shape) : []
}

/**
 * The events that paint a form's errors: each message in the alert of its field, and every other alert of the form
 * emptied, so an error fixed goes away. With no errors, every alert emptied.
 */
export async function errorEvents(formId: string, fields: string[], errors: Map<string, string>): Promise<string[]> {
  const { escape } = await import('@newt-js/html')
  return [...new Set([...fields, ...errors.keys(), FORM_ERROR])].map(field => patchElements(
    `<span>${escape(errors.get(field) ?? '')}</span>`,
    { selector: `#${formId} [data-error-for="${field}"]`, mode: 'inner' },
  ))
}
