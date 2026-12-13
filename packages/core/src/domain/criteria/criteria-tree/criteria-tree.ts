import type { Condition }    from '../criteria/condition'
import type { Operator }     from '../criteria/condition'
import type { Criteria }     from '../criteria/criteria'
import type { CriteriaNode } from '../criteria/criteria-node'

const OPERATORS = new Set<string>(['eq', 'ne', 'in', 'gt', 'gte', 'lt', 'lte', 'ieq', 'icontains'] satisfies Operator[])

export function criteriaTree<Row>(criteria: Criteria<Row> = {}): CriteriaNode {
  const of: CriteriaNode[] = []
  for (const [field, criterion] of Object.entries(criteria)) {
    if (criterion === undefined) {
      continue
    }
    if (field === 'and') {
      of.push({ kind: 'all', of: (criterion as Criteria<Row>[]).map(each => criteriaTree(each)) })
    } else if (field === 'or') {
      of.push({ kind: 'any', of: (criterion as Criteria<Row>[]).map(each => criteriaTree(each)) })
    } else {
      const condition: Condition<unknown> = isCondition(criterion)
        ? Object.fromEntries(Object.entries(criterion).filter(([, operand]) => operand !== undefined))
        : { eq: criterion }
      if (Object.keys(condition).length > 0) {
        of.push({ kind: 'field', field, condition })
      }
    }
  }
  return of.length === 1 ? of[0]! : { kind: 'all', of }
}

// A plain object whose keys are all operators is a condition; anything else is a value to equal.
function isCondition(value: unknown): value is Condition<unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) {
    return false
  }
  return Object.keys(value).every(key => OPERATORS.has(key))
}
