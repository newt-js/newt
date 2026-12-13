/** `text` put at `from`, in place of what is between `from` and `to`, if anything. */
export type TextEdit = { from: number, to?: number, text: string }

/** `text` with `inserted` in place of what is between `from` and `to`. */
export const spliced = (text: string, from: number, to: number, inserted: string) => `${text.slice(0, from)}${inserted}${text.slice(to)}`

/** `items` between `open` and `close`, one per line, each followed by `comma`, at `indent`. */
export const block = (open: string, items: string[], close: string, indent: string, comma: string) =>
  `${open}\n${items.map(each => `${indent}  ${each}${comma}\n`).join('')}${indent}${close}`

/** `text` with each edit made, by the positions in the text as it was. */
export function appliedEdits(text: string, edits: TextEdit[]): string {
  return edits
    .toSorted((one, other) => other.from - one.from)
    .reduce((edited, { from, to = from, text: inserted }) => spliced(edited, from, to, inserted), text)
}
