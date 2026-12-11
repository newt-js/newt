import type { Child }              from '../render/child'
import type { DatastarAttributes } from './datastar-attributes'
import type { NotReact }           from './not-react'
import type { AttributeValue }     from './value'

/**
 * What every element takes: HTML's global attributes, Datastar's, and none of React's. aria-*, any other data-* and
 * Datastar's with a key are taken too, unchecked: TypeScript takes every attribute with a hyphen that a tag does not
 * name.
 */
export interface GlobalAttributes extends DatastarAttributes, NotReact {
  children?: Child
  id?: string
  class?: string
  style?: string
  title?: string
  lang?: string
  dir?: 'ltr' | 'rtl' | 'auto'
  hidden?: boolean | 'until-found'
  tabindex?: number
  role?: string
  accesskey?: string
  autofocus?: boolean
  contenteditable?: boolean | 'plaintext-only'
  draggable?: boolean
  enterkeyhint?: string
  inert?: boolean
  inputmode?: string
  nonce?: string
  popover?: boolean | 'auto' | 'manual' | 'hint'
  slot?: string
  spellcheck?: boolean
  translate?: 'yes' | 'no'
}

type Target = '_self' | '_blank' | '_parent' | '_top' | (string & {})
type Loading = 'eager' | 'lazy'
type CrossOrigin = boolean | 'anonymous' | 'use-credentials'

interface Anchor extends GlobalAttributes { href?: string, target?: Target, rel?: string, download?: boolean | string, hreflang?: string, type?: string, referrerpolicy?: string }
interface Button extends GlobalAttributes { type?: 'button' | 'submit' | 'reset', disabled?: boolean, name?: string, value?: string, form?: string, popovertarget?: string, popovertargetaction?: 'show' | 'hide' | 'toggle', commandfor?: string, command?: string }
interface Input extends GlobalAttributes {
  type?: 'text' | 'search' | 'email' | 'password' | 'tel' | 'url' | 'number' | 'range' | 'date' | 'datetime-local' | 'time' | 'month' | 'week' | 'color' | 'checkbox' | 'radio' | 'file' | 'hidden' | 'submit' | 'reset' | 'button' | 'image'
  name?: string, value?: string | number, placeholder?: string, checked?: boolean, disabled?: boolean, required?: boolean, readonly?: boolean
  min?: string | number, max?: string | number, step?: string | number, minlength?: number, maxlength?: number, pattern?: string
  autocomplete?: string, multiple?: boolean, accept?: string, list?: string, size?: number, form?: string
}
interface Form extends GlobalAttributes { action?: string, method?: 'get' | 'post' | 'dialog', enctype?: string, novalidate?: boolean, autocomplete?: 'on' | 'off', target?: Target, name?: string }
interface Label extends GlobalAttributes { for?: string }
interface Select extends GlobalAttributes { name?: string, multiple?: boolean, disabled?: boolean, required?: boolean, size?: number, form?: string, autocomplete?: string }
interface Option extends GlobalAttributes { value?: string | number, selected?: boolean, disabled?: boolean, label?: string }
interface Optgroup extends GlobalAttributes { label?: string, disabled?: boolean }
interface Textarea extends GlobalAttributes { name?: string, rows?: number, cols?: number, placeholder?: string, disabled?: boolean, required?: boolean, readonly?: boolean, minlength?: number, maxlength?: number, wrap?: 'soft' | 'hard', autocomplete?: string, form?: string }
interface Fieldset extends GlobalAttributes { disabled?: boolean, name?: string, form?: string }
interface Output extends GlobalAttributes { for?: string, name?: string, form?: string }
interface Progress extends GlobalAttributes { value?: number, max?: number }
interface Meter extends GlobalAttributes { value?: number, min?: number, max?: number, low?: number, high?: number, optimum?: number }
interface Img extends GlobalAttributes { src?: string, alt?: string, width?: number | string, height?: number | string, loading?: Loading, decoding?: 'sync' | 'async' | 'auto', srcset?: string, sizes?: string, crossorigin?: CrossOrigin, fetchpriority?: 'high' | 'low' | 'auto' }
interface Source extends GlobalAttributes { src?: string, srcset?: string, sizes?: string, media?: string, type?: string, width?: number, height?: number }
interface Media extends GlobalAttributes { src?: string, controls?: boolean, autoplay?: boolean, loop?: boolean, muted?: boolean, playsinline?: boolean, preload?: 'none' | 'metadata' | 'auto', poster?: string, width?: number | string, height?: number | string }
interface Track extends GlobalAttributes { src?: string, kind?: string, srclang?: string, label?: string, default?: boolean }
interface Canvas extends GlobalAttributes { width?: number, height?: number }
interface Iframe extends GlobalAttributes { src?: string, srcdoc?: string, name?: string, allow?: string, sandbox?: string, loading?: Loading, referrerpolicy?: string, width?: number | string, height?: number | string }
interface Link extends GlobalAttributes { rel?: string, href?: string, type?: string, media?: string, as?: string, crossorigin?: CrossOrigin, integrity?: string, sizes?: string, hreflang?: string, fetchpriority?: 'high' | 'low' | 'auto' }
interface Meta extends GlobalAttributes { name?: string, content?: string, charset?: string, 'http-equiv'?: string, property?: string, media?: string }
interface Script extends GlobalAttributes { src?: string, type?: string, async?: boolean, defer?: boolean, nomodule?: boolean, crossorigin?: CrossOrigin, integrity?: string, referrerpolicy?: string }
interface Style extends GlobalAttributes { media?: string, blocking?: string }
interface Base extends GlobalAttributes { href?: string, target?: Target }
interface TableCell extends GlobalAttributes { colspan?: number, rowspan?: number, headers?: string, scope?: 'row' | 'col' | 'rowgroup' | 'colgroup', abbr?: string }
interface Col extends GlobalAttributes { span?: number }
interface Dialog extends GlobalAttributes { open?: boolean, closedby?: 'any' | 'closerequest' | 'none' }
interface Details extends GlobalAttributes { open?: boolean, name?: string }
interface Ol extends GlobalAttributes { start?: number, reversed?: boolean, type?: '1' | 'a' | 'A' | 'i' | 'I' }
interface Li extends GlobalAttributes { value?: number }
interface Time extends GlobalAttributes { datetime?: string }
interface Quote extends GlobalAttributes { cite?: string }
interface Edit extends GlobalAttributes { cite?: string, datetime?: string }
interface Data extends GlobalAttributes { value?: string | number }
interface Html extends GlobalAttributes { lang?: string }
interface Template extends GlobalAttributes { shadowrootmode?: 'open' | 'closed' }
interface Area extends GlobalAttributes { alt?: string, coords?: string, shape?: string, href?: string, target?: Target, download?: boolean | string, rel?: string }
interface MapElement extends GlobalAttributes { name?: string }
interface Embed extends GlobalAttributes { src?: string, type?: string, width?: number | string, height?: number | string }

/** SVG's elements take any attribute: their names are many and camelCased (viewBox), and none is React's. */
interface Svg extends GlobalAttributes { [attribute: string]: unknown }

type SvgTag = 'svg' | 'g' | 'path' | 'circle' | 'ellipse' | 'line' | 'polyline' | 'polygon' | 'rect' | 'text' | 'tspan' | 'use'
  | 'defs' | 'symbol' | 'clipPath' | 'mask' | 'pattern' | 'linearGradient' | 'radialGradient' | 'stop' | 'filter'
  | 'foreignObject' | 'image' | 'marker'

type Plain = 'div' | 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'header' | 'footer' | 'main' | 'nav' | 'aside'
  | 'section' | 'article' | 'address' | 'hgroup' | 'search' | 'ul' | 'menu' | 'dl' | 'dt' | 'dd' | 'figure' | 'figcaption'
  | 'table' | 'caption' | 'thead' | 'tbody' | 'tfoot' | 'tr' | 'colgroup' | 'strong' | 'em' | 'b' | 'i' | 'u' | 's'
  | 'small' | 'mark' | 'code' | 'pre' | 'kbd' | 'samp' | 'var' | 'sub' | 'sup' | 'abbr' | 'cite' | 'dfn' | 'bdi' | 'bdo'
  | 'ruby' | 'rt' | 'rp' | 'br' | 'hr' | 'wbr' | 'picture' | 'noscript' | 'summary' | 'legend' | 'head' | 'body' | 'title'
  | 'slot'

/** Each attribute may also be null, which leaves it out, as false and undefined do: `name={named ? 'x' : null}`. */
type OrNull<T> = { [name in keyof T]?: T[name] | null | undefined }

/** Every element the compiler knows, with its own attributes; a custom element (a tag with a hyphen) takes any. */
export type IntrinsicElements = { [tag in keyof Tags]: OrNull<Tags[tag]> }

type Tags = { [tag in Plain]: GlobalAttributes } & { [tag in SvgTag]: Svg } & {
  a: Anchor, button: Button, input: Input, form: Form, label: Label, select: Select, option: Option, optgroup: Optgroup,
  textarea: Textarea, fieldset: Fieldset, output: Output, progress: Progress, meter: Meter, img: Img, source: Source,
  video: Media, audio: Media, track: Track, canvas: Canvas, iframe: Iframe, link: Link, meta: Meta, script: Script,
  style: Style, base: Base, td: TableCell, th: TableCell, col: Col, dialog: Dialog, details: Details, ol: Ol, li: Li,
  time: Time, blockquote: Quote, q: Quote, del: Edit, ins: Edit, data: Data, html: Html, template: Template, area: Area,
  map: MapElement, embed: Embed,
} & { [custom: `${string}-${string}`]: GlobalAttributes & { [attribute: string]: unknown } }
