/** `text` put at `from`, in place of what is between `from` and `to`, if anything. */
export type TextEdit = { from: number, to?: number, text: string }

/** `text` with each edit made, by the positions in the text as it was. */
export function appliedEdits(text: string, edits: TextEdit[]): string {
  return edits
    .toSorted((one, other) => other.from - one.from)
    .reduce((edited, { from, to = from, text: inserted }) => `${edited.slice(0, from)}${inserted}${edited.slice(to)}`, text)
}
