import type { Html }          from '@newt-js/html'
// --------------------------------------------------------
import { runAsActor }         from '../../../../domain/actor/run-as-actor/run-as-actor'
import type { HttpRequest }   from '../../request/http-request'
import { HttpRouter }         from '../../router/http-router/http-router'
import type { Authenticator } from '../../session/authenticator'
import type { Guard }         from '../guard/guard'
import { htmlAnswer }         from '../html-answer/html-answer'
import type { Layout }        from '../layout/layout'
import type { Page }          from '../page/page'
import type { PageProps }     from '../page/page'
import { routeOfPage }        from '../route-of-page/route-of-page'
import { shapeOf }            from '../route-of-page/route-of-page'

export type PagesOptions = {
  /** How to know who asks, as the context's API knows it: each page runs as them, and its guards see them. */
  authenticate?: Authenticator
}

/** A page with what frames and guards it: the layouts and guards of its folder and every folder above, outermost first. */
type FoundPage = { paint: Page, layouts: Layout[], guards: Guard[] }

/**
 * The router of a context's pages, from its folder: each `**\/page.tsx` is a GET at its path under `prefix`, its folders
 * the path and a `[param]` one of its segments. A `guard.ts` guards, and a `layout.tsx` frames, every page in its folder
 * and under it. Two pages at one path stop it, naming both.
 */
export async function pagesAt(folder: string, prefix: string, { authenticate }: PagesOptions = {}): Promise<HttpRouter> {
  const files = [...new Bun.Glob('**/{page.tsx,layout.tsx,guard.ts}').scanSync({ cwd: folder })].map(file => file.replaceAll('\\', '/'))
  const given = async <T>(file: string, what: string): Promise<T> => {
    const { default: given } = await import(`${folder}/${file}`) as { default?: T }
    if (typeof given !== 'function') {
      throw new Error(`${file} gives no ${what}: export default ${what}(…)`)
    }
    return given
  }
  const at = (name: string) => new Map(files.filter(file => file === name || file.endsWith(`/${name}`)).map(file => [folderOf(file), file]))
  const layouts = at('layout.tsx')
  const guards = at('guard.ts')
  const router = new HttpRouter({ prefix })
  const taken = new Map<string, string>()
  for (const file of [...at('page.tsx').values()].sort()) {
    const path = routeOfPage(file, prefix)
    const other = taken.get(shapeOf(path))
    if (other) {
      throw new Error(`${other} and ${file} are both the page at ${prefix}${path || '/'}`)
    }
    taken.set(shapeOf(path), file)
    const above = foldersAbove(folderOf(file))
    const found: FoundPage = {
      paint: await given<Page>(file, 'page'),
      layouts: await Promise.all(above.flatMap(each => layouts.has(each) ? [given<Layout>(layouts.get(each)!, 'layout')] : [])),
      guards: await Promise.all(above.flatMap(each => guards.has(each) ? [given<Guard>(guards.get(each)!, 'guard')] : [])),
    }
    // Who may see it is its guards' to say, not the router's.
    router.get(path, request => answer(found, request, authenticate), { public: true })
  }
  return router
}

async function answer({ paint, layouts, guards }: FoundPage, request: HttpRequest, authenticate?: Authenticator): Promise<Response> {
  const actor = authenticate ? await authenticate(request) : null
  const props: PageProps = { request, params: request.params as Record<string, string>, actor }
  const run = async () => {
    for (const each of guards) {
      const stopped = await each(props)
      if (stopped) {
        return stopped
      }
    }
    const painted = await paint(props)
    if (painted instanceof Response) {
      return painted
    }
    let framed: Promise<Html> = Promise.resolve(painted)
    for (const each of layouts.toReversed()) {
      framed = Promise.resolve(each({ ...props, children: framed }))
    }
    return htmlAnswer(await framed)
  }
  return actor ? runAsActor(actor, run) : run()
}

/** The folder of a file under the pages' folder: '' for one at its root. */
function folderOf(file: string): string {
  return file.includes('/') ? file.slice(0, file.lastIndexOf('/')) : ''
}

/** A folder and every folder above it, outermost first: '' and then 'contacts' for 'contacts'. */
function foldersAbove(folder: string): string[] {
  const parts = folder === '' ? [] : folder.split('/')
  return ['', ...parts.map((_, index) => parts.slice(0, index + 1).join('/'))]
}
