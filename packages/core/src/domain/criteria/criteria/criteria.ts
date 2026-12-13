/** What a field of a row is asked: every operator given must hold. */
export type Condition<V> = {
  eq?: V | undefined
  ne?: V | undefined
  in?: readonly V[] | undefined
  gt?: V | undefined
  gte?: V | undefined
  lt?: V | undefined
  lte?: V | undefined
  ieq?: V | undefined
  icontains?: V | undefined
}

export type Operator = keyof Condition<unknown>

export type CriteriaNode =
  | { kind: 'all', of: CriteriaNode[] }
  | { kind: 'any', of: CriteriaNode[] }
  | { kind: 'field', field: string, condition: Condition<unknown> }

export type Criteria<Row> = { [K in keyof Row]?: Row[K] | Condition<Row[K]> | undefined } & {
  and?: readonly Criteria<Row>[]
  or?: readonly Criteria<Row>[]
}

/** The criteria that ask both at once. */
export function allOf<Row>(a: Criteria<Row>, b: Criteria<Row>): Criteria<Row> {
  return { and: [a, b] } as Criteria<Row>
}
