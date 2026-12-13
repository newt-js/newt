/** A time Datastar reads: `300ms`, `1s`. */
export type Duration = `${number}ms` | `${number}s`

/** How `data-on:<event>` runs: Datastar's modifiers, typed. */
export type OnModifiers = {
  /** Waits until the events stop for this long, then runs once. */
  debounce?: Duration
  /** Runs at most once every so long. */
  throttle?: Duration
  /** Waits this long before running. */
  delay?: Duration
  once?: boolean
  passive?: boolean
  capture?: boolean
  /** Calls preventDefault: a form that is not sent by the browser. */
  prevent?: boolean
  /** Calls stopPropagation. */
  stop?: boolean
  /** Listens on the window: a key pressed anywhere. */
  window?: boolean
  /** Runs when the event happens outside the element: a click that closes a menu. */
  outside?: boolean
  /** Runs inside a view transition. */
  viewtransition?: boolean
}

const ORDER: (keyof OnModifiers)[] = ['debounce', 'throttle', 'delay', 'once', 'passive', 'capture', 'prevent', 'stop', 'window', 'outside', 'viewtransition']

/**
 * `data-on:<event>` with its modifiers, which JSX cannot write as a name (`__debounce.300ms` holds a dot). Spread it:
 * `<input {...on('input', "@get('/rows')", { debounce: '300ms' })} />`.
 */
export function on(event: string, expression: string, modifiers: OnModifiers = {}): { [name: `data-on:${string}`]: string } {
  const suffix = ORDER.map(name => {
    const value = modifiers[name]
    if (value === undefined || value === false) {
      return ''
    }
    return value === true ? `__${name}` : `__${name}.${value}`
  }).join('')
  return { [`data-on:${event}${suffix}`]: expression }
}

/**
 * What runs as an element comes into view: Datastar's `data-on-intersect`, which `on` cannot write, as it is not an
 * event of the element's. Once, by default: the last row of a list that asks for the next page.
 *
 * ```tsx
 * <Row {...onIntersect(refresh(ContactRows, { append: true, input: { cursor } }))} />
 * // <tr data-on-intersect__once="@get('/_newt/regions/contact-rows?append&input=…')">
 * ```
 */
export function onIntersect(expression: string, { once = true }: { once?: boolean } = {}): { [name: `data-on-intersect${string}`]: string } {
  return { [`data-on-intersect${once ? '__once' : ''}`]: expression }
}
