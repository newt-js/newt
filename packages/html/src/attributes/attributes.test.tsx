/** @jsxImportSource @newt-js/html */
import { describe } from 'bun:test'
import { expect }   from 'bun:test'
import { test }     from 'bun:test'
// --------------------------------------------------------
import { on }       from '../datastar/on'
import { render }   from '../render/render'

// What compiles and what does not is the test: `bun run typecheck` fails if an @ts-expect-error has no error under it.
describe('attributes', () => {
  test('takes each tag\'s own attributes, Datastar\'s, ARIA and data-*', async () => {
    const html = await render(
      <form method="post" data-signals={{ name: '', open: false }}>
        <label for="name">Nombre</label>
        <input id="name" type="text" class="input" required data-bind:name aria-describedby="name-error" data-testid="name" />
        <button type="submit" data-on:click="$open = false" {...on('keydown', 'x', { window: true })}>Crear</button>
      </form>,
    )
    expect(html).toBe(
      '<form method="post" data-signals="{&quot;name&quot;:&quot;&quot;,&quot;open&quot;:false}">'
      + '<label for="name">Nombre</label>'
      + '<input id="name" type="text" class="input" required data-bind:name aria-describedby="name-error" data-testid="name">'
      + '<button type="submit" data-on:click="$open = false" data-on:keydown__window="x">Crear</button>'
      + '</form>',
    )
  })

  test('takes any attribute on SVG and on custom elements', async () => {
    expect(await render(<svg viewBox="0 0 10 10"><path d="M0 0" stroke-width={2} /></svg>))
      .toBe('<svg viewBox="0 0 10 10"><path d="M0 0" stroke-width="2"></path></svg>')
    expect(await render(<my-chart points="3" />)).toBe('<my-chart points="3"></my-chart>')
  })

  test('refuses what React writes, saying what to write instead', () => {
    // @ts-expect-error use class
    void <div className="x" />
    // @ts-expect-error use for
    void <label htmlFor="x" />
    // @ts-expect-error use data-on:<event>
    void <button onClick="x" />
    // @ts-expect-error no handler in an attribute, HTML's neither
    void <button onclick="x" />
    // @ts-expect-error a style is text, not an object
    void <div style={{ color: 'red' }} />
  })

  test('refuses Datastar before 1.0, which wrote a hyphen for the colon', () => {
    // @ts-expect-error use data-on:click
    void <button data-on-click="x" />
  })

  test('refuses a value of the wrong kind', () => {
    // @ts-expect-error a type an input does not have
    void <input type="txt" />
    // @ts-expect-error an expression is text
    void <div data-show={true} />
    // @ts-expect-error a cell spans a number of columns
    void <td colspan="two" />
  })
})
