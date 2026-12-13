import type { Condition }    from '../../../../domain/criteria/criteria/criteria'
import type { CriteriaNode } from '../../../../domain/criteria/criteria/criteria'
import type { SqlDialect }   from '../sql-dialect/sql-dialect'

/** How a field is kept: its column, and each value it is compared with. */
export type WhereContext = {
  column(field: string): string
  value(field: string, operand: unknown): unknown
}

/** Criteria as a condition of SQL, their values pushed to params. */
export function whereClause(node: CriteriaNode, dialect: SqlDialect, context: WhereContext, params: unknown[]): string {
  const joined = (parts: string[], glue: string, none: string) => parts.length === 0 ? none : parts.length === 1 ? parts[0]! : `(${parts.join(glue)})`
  switch (node.kind) {
    case 'all': return joined(node.of.map(each => whereClause(each, dialect, context, params)).filter(part => part !== dialect.always), ' AND ', dialect.always)
    case 'any': return joined(node.of.map(each => whereClause(each, dialect, context, params)), ' OR ', dialect.never)
    case 'field': return joined(fieldConditions(node.field, node.condition, dialect, context, params), ' AND ', dialect.always)
  }
}

/** Each bound's operator, and the one it takes before a NUL. */
const BOUNDS: Record<string, [string, string]> = { gt: ['>', '>'], gte: ['>=', '>'], lt: ['<', '<='], lte: ['<=', '<='] }

/** One condition per operator. A text with a NUL, which no column holds, equals nothing, and as a bound compares with the text before it. */
function fieldConditions(field: string, condition: Condition<unknown>, dialect: SqlDialect, context: WhereContext, params: unknown[]): string[] {
  const column = dialect.quote(context.column(field))
  const value = (operand: unknown) => {
    params.push(context.value(field, operand))
    return dialect.param(params.length)
  }
  const nul = (operand: unknown) => typeof operand === 'string' && operand.includes('\u0000')
  return Object.entries(condition).map(([operator, operand]) => {
    switch (operator) {
      case 'eq': return operand === null ? `${column} IS NULL` : nul(operand) ? dialect.never : `${column} = ${value(operand)}`
      case 'ne': return operand === null ? `${column} IS NOT NULL` : nul(operand) ? dialect.always : dialect.distinct(column, value(operand))
      case 'in': {
        const values = (operand as unknown[]).filter(each => each !== null)
        const list = values.filter(each => !nul(each))
        const among = list.length === 0 ? dialect.never : `${column} IN (${list.map(value).join(', ')})`
        return values.length === (operand as unknown[]).length ? among : `(${among} OR ${column} IS NULL)`
      }
      case 'gt': case 'gte': case 'lt': case 'lte': {
        const [plain, beforeNul] = BOUNDS[operator]!
        return nul(operand) ? `${column} ${beforeNul} ${value((operand as string).split('\u0000')[0])}` : `${column} ${plain} ${value(operand)}`
      }
      case 'ieq': case 'icontains': return typeof operand !== 'string' || nul(operand) ? dialect.never : dialect[operator](column, () => value(operand))
      default: throw new Error(`Unknown operator '${operator}' on '${field}'`)
    }
  })
}
