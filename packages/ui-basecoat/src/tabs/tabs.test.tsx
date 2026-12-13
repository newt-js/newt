/** @jsxImportSource @newt-js/html */
import { expect }    from 'bun:test'
import { test }      from 'bun:test'
// --------------------------------------------------------
import type { Bind } from '../controls/controls'
import { Tabs }      from './tabs'

/** A signal's path, as field() would give it from a schema. */
const at = (path: string) => path as Bind

test('a tab gives its value to the signal, says aria-selected="true" while the signal has it, and runs what follows', async () => {
  const painted = String(await <Tabs bind={at('kind')} label="Tipo" items={[['', 'Todos'], ['person', 'Personas']]} then="@get('/rows')" />)

  // A true of data-attr would give aria-selected="", which Basecoat does not read as chosen: it is said as text.
  expect(painted).toBe([
    '<div class="tabs"><nav role="tablist" aria-label="Tipo" aria-orientation="horizontal">',
    '<button type="button" role="tab" data-attr:aria-selected="String($kind === &quot;&quot;)" data-on:click="$kind = &quot;&quot;; @get(&#39;/rows&#39;)">Todos</button>',
    '<button type="button" role="tab" data-attr:aria-selected="String($kind === &quot;person&quot;)" data-on:click="$kind = &quot;person&quot;; @get(&#39;/rows&#39;)">Personas</button>',
    '</nav></div>',
  ].join(''))
})
