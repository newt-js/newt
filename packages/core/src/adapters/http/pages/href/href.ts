/** The name of the file of a context's pages that says their paths: written by `pagesAt`, never by hand. */
export const PAGES_GEN = 'pages.gen.ts'

/** The params a page's path takes, by name: `/contacts/:id` takes `{ id: string }`. */
export type ParamsOf<Path extends string> =
  Path extends `${string}:${infer Param}/${infer Rest}` ? { [Name in Param]: string } & ParamsOf<`/${Rest}`>
    : Path extends `${string}:${infer Param}` ? { [Name in Param]: string }
      : Record<never, never>

/** What `href` takes after a path: its params, if it has any. */
export type HrefArgs<Path extends string> = keyof ParamsOf<Path> extends never ? [] : [params: ParamsOf<Path>]

/** A link to one of the pages, from its path as its folders say it: `href('/contacts/:id', { id })`. */
export type Href<Path extends string> = <Each extends Path>(path: Each, ...params: HrefArgs<Each>) => string

/**
 * The `href` of a context's pages, under their prefix: only a path one of them has, its params filled in and escaped.
 * Its `pages.gen.ts` makes it, with the union of their paths: a page moved or gone is a link that does not compile.
 */
export function hrefTo<Path extends string>(prefix: string): Href<Path> {
  return (path, ...[params]) => {
    const values = (params ?? {}) as Record<string, string>
    const filled = path.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(values[name]!))
    return filled === '/' && prefix !== '' ? prefix : `${prefix}${filled}`
  }
}

/** The text of a context's `pages.gen.ts`: the paths of its pages, as a type, and their `href`. */
export function pagesGenOf(paths: string[], prefix: string): string {
  const union = paths.length === 0 ? ' never' : [...new Set(paths)].sort().map(path => `\n  | '${path}'`).join('')
  return [
    '// The paths of these pages, from the folders of their page.tsx: pagesAt writes it, as they change. Never by hand.',
    'import { hrefTo } from \'@newt-js/core/http\'',
    '',
    `export type PagePath =${union}`,
    '',
    '/** A link to one of these pages: `href(\'/contacts/:id\', { id })`. */',
    `export const href = hrefTo<PagePath>('${prefix.replaceAll('\\', '\\\\').replaceAll('\'', '\\\'')}')`,
    '',
  ].join('\n')
}

/** Writes a context's `pages.gen.ts` in its folder, if what it says changed: not once deployed, where nobody reads it. */
export async function writePagesGen(folder: string, paths: string[], prefix: string): Promise<void> {
  if (process.env['NODE_ENV'] === 'production') return
  const file = Bun.file(`${folder}/${PAGES_GEN}`)
  const text = pagesGenOf(paths, prefix)
  if (!await file.exists() || await file.text() !== text) await Bun.write(file, text)
}
