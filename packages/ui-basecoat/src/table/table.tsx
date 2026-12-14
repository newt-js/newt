/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

export type TableProps = Passthrough & {
  /** The name of each column, in order: `<VisuallyHidden>` for one only a screen reader needs. */
  head: Child[]
  /**
   * On a phone, under 640px wide, each row a card: its first cell across the top, the others below it, its buttons at
   * the end, and no head. A table of things more than of figures.
   */
  cards?: boolean
  /** Its body: a `<TableBody>`, or a region that paints one. */
  children?: Child
}

/** A table with its head: its body is a `<TableBody>` of `<Row>`s, often a region. */
export function Table({ head, cards, children, ...rest }: TableProps) {
  return (
    <div class="table-container" data-cards={cards} {...passthroughOf(rest)}>
      <table class="table">
        <thead><tr>{head.map(each => <th>{each}</th>)}</tr></thead>
        {children}
      </table>
    </div>
  )
}

/** The body of a table: one element, so a region may paint it and be given its id. */
export function TableBody({ children, ...rest }: Passthrough & { children?: Child }) {
  return <tbody {...passthroughOf(rest)}>{children}</tbody>
}

/** A row of a table. */
export function Row({ children, ...rest }: Passthrough & { children?: Child }) {
  return <tr {...passthroughOf(rest)}>{children}</tr>
}

export type CellProps = Passthrough & {
  /** How many columns it takes: all of them, for a row that says the table is empty. */
  span?: number
  /** `end` for its buttons, at the end of the row, on one line. */
  align?: 'start' | 'end'
  children?: Child
}

/** A cell of a row. */
export function Cell({ span, align, children, ...rest }: CellProps) {
  return <td colspan={span} data-align={align} {...passthroughOf(rest)}>{children}</td>
}
