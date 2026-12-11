/** @jsxImportSource @newt-js/html */
import { FieldError }       from '@newt-js/core/http'
import type { Child }       from '@newt-js/html'
import { Html }             from '@newt-js/html'
import { render }           from '@newt-js/html'
// --------------------------------------------------------
import type { Bind }        from '../controls/controls'
import { Input }            from '../controls/controls'
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type FieldProps = Passthrough & {
  label: string
  /** The signal of its control, as `field(createContact, 'name')` gives it: its last name is the field its errors are for. */
  bind: Bind
  /** A line below it, that says what to write. */
  hint?: string
  /** Its control, if not a text box: a `<Select>`, bound to the same signal. */
  children?: Child
}

/** The controls a label names, and whose opening tag is given an id. */
const CONTROL = /^<(input|select|textarea)\b((?:\s[^>]*)?)>/

/**
 * A field of a form: its label, its control, and the alert for its errors, which its action fills in when it refuses
 * it. A text box bound to `bind` unless it is given another control.
 */
export async function Field({ label, bind, hint, children, ...rest }: FieldProps) {
  const name = bind.slice(bind.lastIndexOf('.') + 1)
  const painted = (await render(children ?? <Input bind={bind} />)).trimStart()
  const opening = CONTROL.exec(painted)
  const own = opening ? /\sid="([^"]+)"/.exec(opening[2]!)?.[1] : undefined
  const id = own ?? `field-${bind.replaceAll('.', '-')}-${crypto.randomUUID().slice(0, 8)}`
  const control = opening && own === undefined
    ? `<${opening[1]} id="${id}" aria-describedby="${id}-error"${opening[2]}>${painted.slice(opening[0].length)}`
    : painted
  return (
    <div class="field" {...passthroughOf(rest)}>
      <label for={id}>{label}</label>
      {new Html(control)}
      {hint !== undefined && <p>{hint}</p>}
      <FieldError name={name} id={`${id}-error`} />
    </div>
  )
}
