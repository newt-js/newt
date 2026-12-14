import { escape }     from '../escape/escape'
import { Html }       from '../html/html'
import type { Child } from './child'

/** A child as HTML: elements awaited, lists in order, text escaped, and nothing for null, undefined and booleans. */
export async function render(child: Child): Promise<string> {
  return paint(child, escape)
}

/**
 * The text of a `<style>` or a `<script>` of `tag`, as written: the browser reads no entity there, so an escaped
 * quote would break the CSS or the script. Only a closing tag of its own is broken (`</script` is `<\/script`, the same
 * text to CSS and to JavaScript), so that no text can end the element early.
 */
export async function renderRaw(child: Child, tag: string): Promise<string> {
  const closing = new RegExp(`</(${tag})`, 'gi')
  return paint(child, text => text.replace(closing, '<\\/$1'))
}

async function paint(child: Child, text: (value: string) => string): Promise<string> {
  if (child instanceof Promise) {
    return (await child).value
  }
  if (child instanceof Html) {
    return child.value
  }
  if (Array.isArray(child)) {
    return (await Promise.all(child.map(each => paint(each, text)))).join('')
  }
  if (child === null || child === undefined || typeof child === 'boolean') {
    return ''
  }
  return text(String(child))
}
