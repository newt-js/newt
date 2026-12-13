import type { PageRequest } from '../../domain/pagination/page-request'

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

/** The page a request asks for, by its `size` (1 to 100, 20 if none) and its `cursor`. */
export function pageRequestFrom(request: Request): PageRequest {
  const params = new URL(request.url).searchParams
  const size = Number.parseInt(params.get('size') ?? '', 10)
  const cursor = params.get('cursor') || undefined
  return { size: Number.isFinite(size) ? Math.min(MAX_SIZE, Math.max(1, size)) : DEFAULT_SIZE, cursor }
}
