/** @jsxImportSource @newt-js/html */
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type AvatarProps = Passthrough & {
  /** Whose it is: its initials are painted, in a colour that is always the same for the same name. */
  name: string
}

/** How many colours an avatar may have: kit.css paints each, data-tone 0 to 7. */
const TONES = 8

/** Its initials: the first letter of its first two words with one, `Ana García` → `AG`, `Cliente 012` → `C`. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(word => /\p{L}/u.test(word))
  return words.slice(0, 2).map(word => [...word.replace(/^[^\p{L}]+/u, '')][0] ?? '').join('').toLocaleUpperCase('es')
}

/** Its colour, 0 to 7: from its name, so the same name has the same one in every page and every day. */
export function toneOf(name: string): number {
  let hash = 0
  for (const each of name.trim().toLocaleLowerCase('es')) {
    hash = (hash * 31 + each.codePointAt(0)!) >>> 0
  }
  return hash % TONES
}

/** Someone's initials in a circle: beside their name, in a row or a card. A screen reader reads the name beside it. */
export function Avatar({ name, ...rest }: AvatarProps) {
  return <span class="ui-avatar" data-tone={toneOf(name)} aria-hidden="true" {...passthroughOf(rest)}>{initialsOf(name)}</span>
}
