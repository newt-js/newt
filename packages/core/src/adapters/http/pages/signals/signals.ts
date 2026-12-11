import type { z }         from 'zod'
// --------------------------------------------------------
import type { AnyAction } from '../action/action'
import type { InputOf }   from '../action/action'
import { isAction }       from '../action/action'
import { signalsNameOf }  from '../action/action'
import type { Region }    from '../region/region'
import { isRegion }       from '../region/region'

/** Whose signals: a region's, those of the page it reads; or an action's, those of its form. */
declare const SIGNAL_PATH: unique symbol

/**
 * A signal's path, as `field()` gives it from a schema: what a control's `bind` takes, so a name written by hand, which
 * no schema checks, does not compile.
 */
export type SignalPath = string & { readonly [SIGNAL_PATH]: true }

export type SignalsOwner = Region<any> | AnyAction

/** The signals of a region or of an action's form, as their schema takes them. */
export type SignalsOf<Owner> = Owner extends Region<infer Schema> ? z.input<Schema> : InputOf<Owner>

/** The name of one of them. */
export type SignalName<Owner> = Extract<keyof SignalsOf<Owner>, string>

/**
 * The path of a signal, for a control's `bind`: `search` for a region's, which are the page's; `createContact.name` for
 * an action's, under its form's name. A name its schema does not have does not compile.
 */
export function field<Owner extends SignalsOwner>(owner: Owner, name: SignalName<Owner>): SignalPath {
  if (isRegion(owner)) {
    return name as string as SignalPath
  }
  if (isAction(owner)) {
    return `${signalsNameOf(owner)}.${name}` as SignalPath
  }
  throw new Error('field() is given a region or an action, whose schema names its signals')
}

/** A signal, as an expression reads it: `$createContact.kind`, for a `data-show`. */
export function signal<Owner extends SignalsOwner>(owner: Owner, name: SignalName<Owner>): string {
  return `$${field(owner, name)}`
}

/**
 * What sets signals, as an expression: `set(createContact, { kind: 'person' })` is `$createContact.kind = "person"`.
 * Each value of the type its schema says, written as JSON; null, for none yet, as a form's `initial` has it.
 */
export function set<Owner extends SignalsOwner>(owner: Owner, values: { [Name in keyof SignalsOf<Owner>]?: SignalsOf<Owner>[Name] | null }): string {
  const names = Object.keys(values) as Array<SignalName<Owner>>
  if (names.length === 0) {
    throw new Error('set() is given no signal to set')
  }
  return names.map(name => `${signal(owner, name)} = ${JSON.stringify(values[name as keyof typeof values])}`).join('; ')
}
