export type Page<T> = {
  items: T[]
  nextCursor?: string
  total?: number
}

export type PageRequest = {
  size: number
  cursor?: string | undefined
}

export type ToPageOptions<T> = {
  size: number
  cursor: (item: T) => string
  total?: number
}

export function toPage<T>(rows: T[], options: ToPageOptions<T>): Page<T> {
  const items = rows.slice(0, options.size)
  const last = items.at(-1)
  return {
    items,
    ...(rows.length > options.size && last !== undefined ? { nextCursor: options.cursor(last) } : {}),
    ...(options.total !== undefined ? { total: options.total } : {}),
  }
}

export function mapPage<T, R>(page: Page<T>, fn: (item: T) => R | undefined): Page<R> {
  return { ...page, items: page.items.map(fn).filter(item => item !== undefined) }
}

export async function allPages<T>(read: (page: PageRequest) => Promise<Page<T>>, size = 100): Promise<T[]> {
  const items: T[] = []
  for (let cursor: string | undefined; ;) {
    const page = await read({ size, cursor })
    items.push(...page.items)
    cursor = page.nextCursor
    if (cursor === undefined) {
      return items
    }
  }
}
