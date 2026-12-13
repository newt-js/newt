import { compare }           from '../compare/compare'
import { criteriaTree }      from '../criteria-tree/criteria-tree'
import type { Condition }    from '../criteria/condition'
import type { Operator }     from '../criteria/condition'
import type { Criteria }     from '../criteria/criteria'
import type { CriteriaNode } from '../criteria/criteria-node'

/** Whether a row meets the criteria, as SQL would answer: a missing field is null, and only A to Z ignore case. */
export function matches<Row>(row: Row, criteria: Criteria<Row> = {}): boolean {
  return holds(row as Record<string, unknown>, criteriaTree(criteria))
}

function holds(row: Record<string, unknown>, node: CriteriaNode): boolean {
  switch (node.kind) {
    case 'all': return node.of.every(each => holds(row, each))
    case 'any': return node.of.some(each => holds(row, each))
    case 'field': return passes(row[node.field] ?? null, node.condition)
  }
}

function passes(value: unknown, condition: Condition<unknown>): boolean {
  return Object.entries(condition).every(([operator, operand]) => {
    const comparable = value !== null && operand !== null
    const text = typeof value === 'string' && typeof operand === 'string'
    switch (operator as Operator) {
      case 'eq': return value === operand
      case 'ne': return value !== operand
      case 'in': return (operand as unknown[]).includes(value)
      case 'gt': return comparable && compare(value, operand) > 0
      case 'gte': return comparable && compare(value, operand) >= 0
      case 'lt': return comparable && compare(value, operand) < 0
      case 'lte': return comparable && compare(value, operand) <= 0
      case 'ieq': return text && lowerAscii(value) === lowerAscii(operand)
      case 'icontains': return text && lowerAscii(value).includes(lowerAscii(operand))
    }
  })
}

function lowerAscii(text: string): string {
  return text.replace(/[A-Z]/g, letter => letter.toLowerCase())
}
