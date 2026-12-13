/** @jsxImportSource @newt-js/html */
import type { SignalPath }  from '@newt-js/core/http'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

/**
 * The signal a control binds, as `field()` gives it from a schema: `search`, or `createContact.name` for a form's own;
 * never a string written by hand, which nothing checks. Written as the value of `data-bind`, never after a colon,
 * where HTML would lower it.
 */
export type Bind = SignalPath

export type InputProps = Passthrough & {
  bind?: Bind
  type?: 'text' | 'search' | 'email' | 'tel' | 'url' | 'number' | 'date' | 'password'
  placeholder?: string
  /** What a screen reader says, for a control with no field around it: a search box. */
  label?: string
  id?: string
  value?: string | number
  required?: boolean
  /** The key that, with ⌘ or Ctrl, puts the cursor in it from anywhere in the page: k, for a search box. */
  shortcut?: string
}

export function Input({ bind, type = 'text', placeholder, label, id, value, required, shortcut, ...rest }: InputProps) {
  const focusing = shortcut === undefined ? {} : {
    'aria-keyshortcuts': `Meta+${shortcut.toUpperCase()}`,
    'data-on:keydown__window': `(evt.metaKey || evt.ctrlKey) && (evt.key.toLowerCase() === ${JSON.stringify(shortcut.toLowerCase())} || evt.code === ${JSON.stringify(`Key${shortcut.toUpperCase()}`)}) && (evt.preventDefault(), el.focus())`,
  }
  return <input class="input" type={type} id={id} data-bind={bind} placeholder={placeholder} aria-label={label} value={value} required={required} {...focusing} {...passthroughOf(rest)} />
}

export type SelectProps = Passthrough & {
  bind?: Bind
  /** Its options, in order: the value each one gives, and what it says. */
  options: ReadonlyArray<readonly [value: string, label: string]>
  label?: string
  id?: string
}

/** A list to choose one from, bound to a signal. */
export function Select({ bind, options, label, id, ...rest }: SelectProps) {
  return (
    <select class="select" id={id} data-bind={bind} aria-label={label} {...passthroughOf(rest)}>
      {options.map(([value, text]) => <option value={value}>{text}</option>)}
    </select>
  )
}

export type SwitchProps = Passthrough & {
  bind?: Bind
  /** What it turns on, beside it. */
  label: string
}

/** A switch, on or off, bound to a signal that is true or false. */
export function Switch({ bind, label, ...rest }: SwitchProps) {
  return (
    <label class="label">
      <input class="input" type="checkbox" role="switch" data-bind={bind} {...passthroughOf(rest)} />
      {label}
    </label>
  )
}
