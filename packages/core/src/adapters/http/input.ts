import { z }                from 'zod'
// --------------------------------------------------------
import type { PageRequest } from '../../domain/pagination/pagination'

/** What a client sent, not yet checked: a route parses it with its contract before it uses it. */
export type Unchecked = any

/** A request's body, as JSON. */
export async function bodyOf(request: Request): Promise<Unchecked> {
  return await request.json()
}

/** A request's query, each param as a string. */
export function queryOf(request: Request): Unchecked {
  return Object.fromEntries(new URL(request.url).searchParams)
}

const DEFAULT_SIZE = 20
const MAX_SIZE = 100

/** A page's size as a query gives it: 1 to 100, 20 if none, or none that is a number. */
function sizeOf(given: string | number | undefined): number {
  const size = Number.parseInt(String(given ?? ''), 10)
  return Number.isFinite(size) ? Math.min(MAX_SIZE, Math.max(1, size)) : DEFAULT_SIZE
}

/**
 * The query of a page, for a list endpoint's `query` to extend: its `size` and `cursor`, never refused, and parsed
 * into the `PageRequest` its use case takes, `({ query: { q, ...page } }) => notes.paginate({ … }, page)`.
 */
export const PageQuery = z.object({
  size: z.union([z.number(), z.string()]).optional().transform(sizeOf),
  cursor: z.string().optional().transform(cursor => cursor || undefined),
})

/** The page a request asks for, by its `size` (1 to 100, 20 if none) and its `cursor`. */
export function pageRequestFrom(request: Request): PageRequest {
  const params = new URL(request.url).searchParams
  return { size: sizeOf(params.get('size') ?? undefined), cursor: params.get('cursor') || undefined }
}
