import { z }               from 'zod'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import type { Operator }   from '../criteria/condition'
import type { Criteria }   from '../criteria/criteria'

/** A field a client may filter by: the row field it stands for, the schema of its value, and the operators it allows. */
export type FilterField = {
  field: string
  value: z.ZodType
  ops: readonly Operator[]
}

export type FilterLimits<Sortable extends string = never> = {
  sort?: readonly Sortable[]
  maxDepth?: number
  maxConditions?: number
}

export type Sort<Sortable extends string> = { field: Sortable, direction?: 'asc' | 'desc' }[]

type Leaf<Fields extends Record<string, FilterField>> = {
  [K in keyof Fields & string]:
    | (Exclude<Fields[K]['ops'][number], 'in'> extends never ? never : { field: K, op: Exclude<Fields[K]['ops'][number], 'in'>, value: z.input<Fields[K]['value']> })
    | ('in' extends Fields[K]['ops'][number] ? { field: K, op: 'in', value: z.input<Fields[K]['value']>[] } : never)
}[keyof Fields & string]

/** The long form of a filter: conditions on fields, grouped by and and or. */
export type FilterNode<Fields extends Record<string, FilterField>> =
  | Leaf<Fields>
  | { and: FilterNode<Fields>[] }
  | { or: FilterNode<Fields>[] }

/** The short form of a filter: values side by side, each equal, for the fields that allow eq. */
export type FilterEquals<Fields extends Record<string, FilterField>> = {
  [K in keyof Fields & string]?: 'eq' extends Fields[K]['ops'][number] ? z.input<Fields[K]['value']> : never
}

export type FilterInput<Fields extends Record<string, FilterField>> = FilterNode<Fields> | FilterEquals<Fields>

export type Filter<Fields extends Record<string, FilterField>, Sortable extends string = never> = {
  readonly schema: z.ZodType<FilterInput<Fields>, FilterInput<Fields>>
  readonly sortSchema: z.ZodType<Sort<Sortable>, Sort<Sortable>>
  parse(input: unknown): FilterInput<Fields>
  parseSort(input: unknown): Sort<Sortable>
  /** Parses the filter, as `parse` does, and gives the criteria of the repository's rows: their type is the one the call expects. */
  toCriteria<Row>(filter: FilterInput<Fields>): Criteria<Row>
  /** Parses the sort, as `parseSort` does, and gives the order of the repository's rows; none for no sort. */
  toOrder<Row>(sort: Sort<Sortable> | undefined): { field: keyof Row & string, direction?: 'asc' | 'desc' }[] | undefined
  fieldOf(name: keyof Fields & string): string
}

export type FilterIssue = { path: string, message: string }

export class InvalidFilter extends ValidationError<{ issues: FilterIssue[] }> {
  readonly code = 'invalid_filter'
  constructor(issues: FilterIssue[]) {
    super(`The filter is not valid: ${said(issues)}`, { issues })
  }
}

export class InvalidSort extends ValidationError<{ issues: FilterIssue[] }> {
  readonly code = 'invalid_sort'
  constructor(issues: FilterIssue[]) {
    super(`The sort is not valid: ${said(issues)}`, { issues })
  }
}

function said(issues: FilterIssue[]): string {
  return issues.map(issue => issue.path ? `${issue.path}: ${issue.message}` : issue.message).join('; ')
}
