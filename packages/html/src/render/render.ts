import { escape }     from '../escape/escape'
import { Html }       from '../html/html'
import type { Child } from './child'

/** A child as HTML: elements awaited, lists in order, text escaped, and nothing for null, undefined and booleans. */
export async function render(child: Child): Promise<string> {
  if (child instanceof Promise) {
    return (await child).value
  }
  if (child instanceof Html) {
    return child.value
  }
  if (Array.isArray(child)) {
    return (await Promise.all(child.map(render))).join('')
  }
  if (child === null || child === undefined || typeof child === 'boolean') {
    return ''
  }
  return escape(String(child))
}
