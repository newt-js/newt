import type { Condition } from './condition'

export type Criteria<Row> = { [K in keyof Row]?: Row[K] | Condition<Row[K]> | undefined } & {
  and?: readonly Criteria<Row>[]
  or?: readonly Criteria<Row>[]
}

/** The criteria that ask both at once. */
export function allOf<Row>(a: Criteria<Row>, b: Criteria<Row>): Criteria<Row> {
  return { and: [a, b] } as Criteria<Row>
}
