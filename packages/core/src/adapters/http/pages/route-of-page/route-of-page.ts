/**
 * The path a page answers at, from its file under the pages' folder: `contacts/[contactId]/page.tsx` is
 * `/contacts/:contactId`, and the folder's own `page.tsx` is its root, `/`, or nothing under a prefix.
 */
export function routeOfPage(file: string, prefix: string): string {
  const folders = file.split('/').slice(0, -1)
  const segments = folders.map(folder => /^\[[A-Za-z_]\w*\]$/.test(folder) ? `:${folder.slice(1, -1)}` : folder)
  const path = segments.map(segment => `/${segment}`).join('')
  return path === '' && prefix === '' ? '/' : path
}

/** The same path whatever its params are called: two pages at `/:a` and `/:b` answer at one. */
export function shapeOf(path: string): string {
  return path.replace(/:\w+/g, ':')
}
