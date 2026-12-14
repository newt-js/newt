/**
 * Datastar's attributes, as Datastar 1 writes them. Each value is an expression Datastar runs in the browser, but
 * `data-signals`, which may be an object.
 *
 * Only these, with no key, are checked. Those with a key after a colon (`data-bind:name`, `data-on:click`,
 * `data-class:hidden`) are taken and not checked: TypeScript checks no attribute with a hyphen that a tag does not
 * name one by one, and there is one name per signal and per event. newt's lint checks them.
 */
export interface DatastarAttributes {
  /** The page's signals: `{ search: '', open: false }`, as an object or as Datastar's own text. */
  'data-signals'?: string | Record<string, unknown>
  /** Binds the element's value to a signal, both ways: `data-bind="name"`, or `data-bind:name`. */
  'data-bind'?: string
  'data-on-intersect'?: string
  'data-on-interval'?: string
  'data-on-signal-patch'?: string
  'data-on-signal-patch-filter'?: string
  /** Runs once, when the element is put in the page: `data-init="@get('/live')"`. */
  'data-init'?: string
  /** Shows the element while the expression holds. */
  'data-show'?: string
  /** Sets the element's text to the expression's value. */
  'data-text'?: string
  /** Classes while their expressions hold: `data-class="{ hidden: !$open }"`, or `data-class:hidden="!$open"`. */
  'data-class'?: string
  'data-attr'?: string
  'data-style'?: string
  'data-computed'?: string
  'data-indicator'?: string
  'data-ref'?: string
  'data-effect'?: string
  'data-ignore'?: boolean
  'data-ignore-morph'?: boolean
  'data-preserve-attr'?: string
  'data-json-signals'?: boolean | string
}
