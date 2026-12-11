/** @jsxImportSource @newt-js/html */
import type { Bind }        from '../controls/controls'
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type TabsProps = Passthrough & {
  /** The signal the one chosen gives its value to. */
  bind: Bind
  /** Its tabs, in order: the value each one gives, and what it says. */
  items: ReadonlyArray<readonly [value: string, label: string]>
  /** What a screen reader calls them: Tipo de contacto. */
  label: string
  /** What runs once one is chosen, its signal already given its value: a region refreshed, say. */
  then?: string
}

/** One value out of a few, as tabs above what they choose: every kind, people or organizations. */
export function Tabs({ bind, items, label, then, ...rest }: TabsProps) {
  return (
    <div class="tabs" {...passthroughOf(rest)}>
      <nav role="tablist" aria-label={label} aria-orientation="horizontal">
        {items.map(([value, text]) => (
          <button
            type="button"
            role="tab"
            data-attr:aria-selected={`String($${bind} === ${JSON.stringify(value)})`}
            data-on:click={`$${bind} = ${JSON.stringify(value)}${then ? `; ${then}` : ''}`}
          >
            {text}
          </button>
        ))}
      </nav>
    </div>
  )
}
