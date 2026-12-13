/** @jsxImportSource @newt-js/html */
import { describe }   from 'bun:test'
import { expect }     from 'bun:test'
import { test }       from 'bun:test'
// --------------------------------------------------------
import { Html }       from './html/html'
import type { Child } from './render/child'
import { render }     from './render/render'

describe('jsx', () => {
  test('paints a tag with its attributes and children', async () => {
    expect(await render(<td class="name" colspan={2}>Ana</td>)).toBe('<td class="name" colspan="2">Ana</td>')
  })

  test('escapes text, so a name is never markup', async () => {
    expect(await render(<p>{'Ana <script>alert(1)</script> & co'}</p>))
      .toBe('<p>Ana &lt;script&gt;alert(1)&lt;/script&gt; &amp; co</p>')
  })

  test('escapes attribute values, so one cannot close its quotes', async () => {
    expect(await render(<a title={'"><script>'}>x</a>)).toBe('<a title="&quot;&gt;&lt;script&gt;">x</a>')
  })

  test('writes true as the attribute alone, and leaves out false, null and undefined', async () => {
    expect(await render(<input disabled={true} checked={false} name={null} value={undefined} />)).toBe('<input disabled>')
  })

  test('closes no void element', async () => {
    expect(await render(<div><br /><img src="a.png" /></div>)).toBe('<div><br><img src="a.png"></div>')
  })

  test('paints nothing for null, undefined and booleans, so a condition can stand in a child', async () => {
    const empty = false
    expect(await render(<p>{null}{undefined}{empty && <b>no</b>}{true}ok</p>)).toBe('<p>ok</p>')
  })

  test('paints a list in its order', async () => {
    expect(await render(<ul>{['a', 'b', 'c'].map(each => <li>{each}</li>)}</ul>)).toBe('<ul><li>a</li><li>b</li><li>c</li></ul>')
  })

  test('paints numbers as text', async () => {
    expect(await render(<td>{0}{1.5}{10n}</td>)).toBe('<td>01.510</td>')
  })
})

describe('components', () => {
  function Row({ name, children }: { name: string, children?: Child }) {
    return <tr><td>{name}</td>{children}</tr>
  }

  test('calls a component with its props and children', async () => {
    expect(await render(<Row name="Ana"><td>person</td></Row>)).toBe('<tr><td>Ana</td><td>person</td></tr>')
  })

  test('awaits an async component: it may read what it shows', async () => {
    async function Count() {
      const total = await Promise.resolve(3)
      return <span>{total} contacts</span>
    }
    expect(await render(<p><Count /></p>)).toBe('<p><span>3 contacts</span></p>')
  })

  test('paints what a component gives, even plain text', async () => {
    const Name = ({ name }: { name: string }) => name
    expect(await render(<b><Name name="A & B" /></b>)).toBe('<b>A &amp; B</b>')
  })

  test('paints a fragment as its children alone', async () => {
    expect(await render(<><i>a</i><i>b</i></>)).toBe('<i>a</i><i>b</i>')
  })
})

describe('Html', () => {
  test('is put as it is: the one way past the escaping', async () => {
    expect(await render(<div>{new Html('<b>trusted</b>')}</div>)).toBe('<div><b>trusted</b></div>')
  })
})

describe('style and script', () => {
  test('keep their text as written: the browser reads no entity there', async () => {
    expect(await render(<style>{'.row::after { content: "›" } a > b { color: red }'}</style>))
      .toBe('<style>.row::after { content: "›" } a > b { color: red }</style>')
    expect(await render(<script type="module">{'if (a < b && c) { go("x") }'}</script>))
      .toBe('<script type="module">if (a < b && c) { go("x") }</script>')
  })

  test('break a closing tag of their own, so that no text ends them early', async () => {
    expect(await render(<script>{'const x = "</script><img src=x onerror=alert(1)>"'}</script>))
      .toBe('<script>const x = "<\\/script><img src=x onerror=alert(1)>"</script>')
    expect(await render(<style>{'a::after { content: "</STYLE>" }'}</style>))
      .toBe('<style>a::after { content: "<\\/STYLE>" }</style>')
  })

  test('escape as ever the text of any other element', async () => {
    expect(await render(<p>{'a > b'}</p>)).toBe('<p>a &gt; b</p>')
  })
})

describe('html', () => {
  test('is a whole page: it comes with its doctype', async () => {
    expect(await render(<html lang="es"><body>hola</body></html>)).toBe('<!DOCTYPE html><html lang="es"><body>hola</body></html>')
  })

  test('any other element comes without it: a part of a page', async () => {
    expect(await render(<tbody><tr><td>a</td></tr></tbody>)).toBe('<tbody><tr><td>a</td></tr></tbody>')
  })
})
