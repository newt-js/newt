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
  class?: string
  children?: Child
  /** Datastar's attributes, as its `data-signals` with what the form starts with: written as they are given. */
  [attribute: `data-${string}`]: unknown
}

/**
 * A form that calls an action, through Datastar and not the browser: what its fields bind is sent as signals. An error
 * of the action is painted where it belongs: each issue beside its field, and any other at the end of the form.
 */
export async function Form({ action, children, ...attributes }: FormProps): Promise<Html> {
  const { jsx } = await import('@newt-js/html/jsx-runtime')
  return jsx('form', {
    ...attributes,
    'id': formIdOf(action),
    'data-on:submit__prevent': post(action),
    'children': [children, alert(jsx, FORM_ERROR)],
  })
}

export type FieldProps = {
  /** The signal it binds, as its schema names it: an issue whose path is this name is painted beside it. */
  name: string
  label: string
  /** Its control: an input, a select or a textarea, given an id and its alert if it has none. */
  children?: Child
}

/** The controls a label names, and whose opening tag is given an id. */
const CONTROL = /^<(input|select|textarea)\b((?:\s[^>]*)?)>/

/** A field of a form, as Basecoat draws one: its label, its control, and the alert its errors are painted in. */
export async function Field({ name, label, children }: FieldProps): Promise<Html> {
  const { render, Html } = await import('@newt-js/html')
  const { jsx } = await import('@newt-js/html/jsx-runtime')
  const painted = (await render(children)).trimStart()
  const opening = CONTROL.exec(painted)
  const own = opening ? /\sid="([^"]+)"/.exec(opening[2]!)?.[1] : undefined
  const id = own ?? `field-${name}-${crypto.randomUUID().slice(0, 8)}`
  const control = opening && own === undefined
    ? `<${opening[1]} id="${id}" aria-describedby="${id}-error"${opening[2]}>${painted.slice(opening[0].length)}`
    : painted
  return jsx('div', {
    class: 'field',
    children: [jsx('label', { for: id, children: label }), new Html(control), alert(jsx, name, `${id}-error`)],
  })
}

type Jsx = typeof import('@newt-js/html/jsx-runtime').jsx

/** Where the errors of a field, or of the whole form, are painted: empty until there is one. */
function alert(jsx: Jsx, of: string, id?: string): Promise<Html> {
  return jsx('p', { 'id': id, 'role': 'alert', 'data-error-for': of, 'children': jsx('span', {}) })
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
