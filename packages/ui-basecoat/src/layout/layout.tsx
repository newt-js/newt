/** @jsxImportSource @newt-js/html */
import type { Child }       from '@newt-js/html'
// --------------------------------------------------------
import type { Passthrough } from '../passthrough/passthrough'
import { passthroughOf }    from '../passthrough/passthrough'

/** The steps of the kit's space between things: 1 is a quarter of a rem, 4 a rem. */
export type Gap = 0 | 1 | 2 | 3 | 4 | 6 | 8

export type Align = 'start' | 'center' | 'end' | 'stretch'

export type StackProps = Passthrough & {
  gap?: Gap
  /** Where its children sit across it: stretched, the whole width, by default. */
  align?: Align
  children?: Child
}

/** Its children one under the other, with a gap between them. */
export function Stack({ gap = 4, align, children, ...rest }: StackProps) {
  return <div class="ui-stack" data-gap={gap} data-align={align} {...passthroughOf(rest)}>{children}</div>
}

export type InlineProps = Passthrough & {
  gap?: Gap
  /** Where its children go along it: `between` puts the first at the start and the last at the end. */
  justify?: 'start' | 'center' | 'end' | 'between'
  /** Where they sit across it: centered by default. */
  align?: Align
  /** Goes on to a new line when they do not fit. */
  wrap?: boolean
  /** Its first child takes what is left of the line: a search box beside its filters. */
  grow?: 'first' | 'last'
  children?: Child
}

/** Its children side by side, with a gap between them. */
export function Inline({ gap = 2, justify, align, wrap, grow, children, ...rest }: InlineProps) {
  return (
    <div class="ui-inline" data-gap={gap} data-justify={justify} data-align={align} data-wrap={wrap} data-grow={grow} {...passthroughOf(rest)}>
      {children}
    </div>
  )
}

export type GridProps = Passthrough & {
  /** How many columns of the same width. */
  columns: 2 | 3 | 4
  gap?: Gap
  children?: Child
}

/** Its children in columns of the same width, as many rows as they take. */
export function Grid({ columns, gap = 4, children, ...rest }: GridProps) {
  return <div class="ui-grid" data-columns={columns} data-gap={gap} {...passthroughOf(rest)}>{children}</div>
}

export type PageProps = Passthrough & {
  /** How wide its content goes, at most: `md`, 48rem, by default. */
  width?: 'sm' | 'md' | 'lg' | 'full'
  children?: Child
}

/** The body of a page: its content in the middle of the screen, as wide as `width` at most. */
export function Page({ width = 'md', children, ...rest }: PageProps) {
  return <main class="ui-page" data-width={width} {...passthroughOf(rest)}>{children}</main>
}
