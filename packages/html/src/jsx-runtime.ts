import type { IntrinsicElements as Elements } from './attributes/html-attributes'
import { escape }                             from './escape/escape'
import { Html }                               from './html/html'
import type { Child }                         from './render/child'
import { render }                             from './render/render'
import { renderRaw }                          from './render/render'

/** The elements whose text the browser reads as it is, CSS or JavaScript: never escaped. */
const RAW = new Set(['style', 'script'])

/** The elements that have no closing tag, nor children. */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

type Props = { children?: Child, [name: string]: unknown }

/** A component: its props, and what it paints, at once or once it has read what it shows. */
export type Component<P = Record<string, unknown>> = (props: P) => Child | Promise<Child>

/**
 * `true` is the attribute alone; `false`, null and undefined leave it out; an object or a list is written as JSON
 * (`data-signals`); any other value as text. Every value is escaped.
 */
function attributesOf(props: Record<string, unknown>): string {
  return Object.entries(props).map(([name, value]) => {
    if (value === false || value === null || value === undefined) {
      return ''
    }
    if (value === true) {
      return ` ${name}`
    }
    const text = typeof value === 'object' ? JSON.stringify(value) : String(value)
    return ` ${name}="${escape(text)}"`
  }).join('')
}

/**
 * What the compiler turns each tag into: `<td class="x">{name}</td>` is `jsx('td', { class: 'x', children: name })`.
 * A tag is written; a component is called, and what it gives is painted. `<html>` is a whole page, so it is given
 * its doctype, which JSX cannot write.
 */
export async function jsx(tag: string | Component<any>, props: Props): Promise<Html> {
  if (typeof tag === 'function') {
    return new Html(await render(await tag(props)))
  }
  const { children, ...attributes } = props
  const open = `<${tag}${attributesOf(attributes)}>`
  if (VOID.has(tag)) {
    return new Html(open)
  }
  const inside = RAW.has(tag) ? await renderRaw(children, tag) : await render(children)
  const doctype = tag === 'html' ? '<!DOCTYPE html>' : ''
  return new Html(`${doctype}${open}${inside}</${tag}>`)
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
  /** Each tag with its own attributes, Datastar's, and none of React's. */
  type IntrinsicElements = Elements
}
