import { escape }     from './escape/escape'
import { Html }       from './html/html'
import type { Child } from './render/child'
import { render }     from './render/render'

/** The elements that have no closing tag, nor children. */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

type Props = { children?: Child, [name: string]: unknown }

/** A component: its props, and what it paints, at once or once it has read what it shows. */
export type Component<P = Record<string, unknown>> = (props: P) => Child | Promise<Child>

/** `true` is the attribute alone; `false`, null and undefined leave it out; any other value is escaped. */
function attributesOf(props: Record<string, unknown>): string {
  return Object.entries(props).map(([name, value]) => {
    if (value === false || value === null || value === undefined) {
      return ''
    }
    return value === true ? ` ${name}` : ` ${name}="${escape(String(value))}"`
  }).join('')
}

/**
 * What the compiler turns each tag into: `<td class="x">{name}</td>` is `jsx('td', { class: 'x', children: name })`.
 * A tag is written; a component is called, and what it gives is painted.
 */
export async function jsx(tag: string | Component<any>, props: Props): Promise<Html> {
  if (typeof tag === 'function') {
    return new Html(await render(await tag(props)))
  }
  const { children, ...attributes } = props
  const open = `<${tag}${attributesOf(attributes)}>`
  return new Html(VOID.has(tag) ? open : `${open}${await render(children)}</${tag}>`)
}

/** The same as jsx: the compiler calls it for elements with several children. */
export const jsxs = jsx

/** `<>…</>`: its children, with no tag around them. */
export function Fragment({ children }: { children?: Child }): Child {
  return children
}

export declare namespace JSX {
  /** What every `<…>` is. */
  type Element = Promise<Html>
  /** What a component may give: a component returns any child, not only an element. */
  type ElementType = string | Component<any>
  interface ElementChildrenAttribute { children: object }
  /** Any tag, with any attribute, for now: each tag's own attributes come next. */
  interface IntrinsicElements { [tag: string]: Record<string, unknown> }
}
