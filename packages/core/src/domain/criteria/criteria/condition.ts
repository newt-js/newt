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
