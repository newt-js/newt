export type TextEdit = { from: number, to?: number, text: string }

export const spliced = (text: string, from: number, to: number, inserted: string) => `${text.slice(0, from)}${inserted}${text.slice(to)}`

export const block = (open: string, items: string[], close: string, indent: string, comma: string) =>
  `${open}\n${items.map(each => `${indent}  ${each}${comma}\n`).join('')}${indent}${close}`

export function appliedEdits(text: string, edits: TextEdit[]): string {
  return edits
    .toSorted((one, other) => other.from - one.from)
    .reduce((edited, { from, to = from, text: inserted }) => spliced(edited, from, to, inserted), text)
}
