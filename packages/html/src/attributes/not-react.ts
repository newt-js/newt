/**
 * What React writes and HTML does not. Each one is typed as the sentence that says what to write instead, so that
 * what the compiler answers is the fix: `Type 'string' is not assignable to type '"use class"'`.
 */
export interface NotReact {
  className?: 'use class'
  htmlFor?: 'use for'
  key?: 'leave it out: nothing is compared, the page is painted again'
  ref?: 'use data-ref:<signal>'
  defaultValue?: 'use value'
  defaultChecked?: 'use checked'
  dangerouslySetInnerHTML?: 'put an Html among the children'
  tabIndex?: 'use tabindex'
  /** No handler in an attribute, React's nor HTML's: Datastar runs what the page does. */
  [handler: `on${string}`]: 'use data-on:<event>, or spread on(<event>, …)' | undefined
  // Datastar before 1.0 wrote a hyphen where it now writes a colon. A hyphenated name is checked only when named
  // here one by one: these are the events written most.
  'data-on-click'?: OldOn
  'data-on-dblclick'?: OldOn
  'data-on-input'?: OldOn
  'data-on-change'?: OldOn
  'data-on-submit'?: OldOn
  'data-on-keydown'?: OldOn
  'data-on-keyup'?: OldOn
  'data-on-focus'?: OldOn
  'data-on-blur'?: OldOn
  'data-on-load'?: OldOn
  'data-on-scroll'?: OldOn
}

type OldOn = 'use data-on:<event>: Datastar 1 writes a colon'
