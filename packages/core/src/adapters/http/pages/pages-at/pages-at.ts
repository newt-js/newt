import { HttpRouter }  from '../../router/http-router/http-router'
import { htmlAnswer }  from '../html-answer/html-answer'
import type { Page }   from '../page/page'
import { routeOfPage } from '../route-of-page/route-of-page'
import { shapeOf }     from '../route-of-page/route-of-page'

const PAGE = 'page.tsx'

/**
 * The router of a context's pages, from its folder: each `**\/page.tsx` is a GET at its path under `prefix`, its folders
 * the path and a `[param]` one of its segments. Two pages at one path stop it, naming both.
 */
export async function pagesAt(folder: string, prefix: string): Promise<HttpRouter> {
  const files = [...new Bun.Glob(`**/${PAGE}`).scanSync({ cwd: folder })].map(file => file.replaceAll('\\', '/')).sort()
  const router = new HttpRouter({ prefix })
  const taken = new Map<string, string>()
  for (const file of files) {
    const path = routeOfPage(file, prefix)
    const other = taken.get(shapeOf(path))
    if (other) {
      throw new Error(`${other} and ${file} are both the page at ${prefix}${path || '/'}`)
    }
    taken.set(shapeOf(path), file)
    const { default: paint } = await import(`${folder}/${file}`) as { default?: Page }
    if (typeof paint !== 'function') {
      throw new Error(`${file} gives no page: export default page(…)`)
    }
    // Who may see it is not the page's to say yet: until guards, a page is open.
    router.get(path, request => htmlAnswer(paint({ request, params: request.params as Record<string, string> })), { public: true })
  }
  return router
}
