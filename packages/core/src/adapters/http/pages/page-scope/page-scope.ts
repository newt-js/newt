import { runtimeScope }   from '../../../../domain/scope/runtime-scope/runtime-scope'
import type { PageProps } from '../page/page'

/** The page being painted now: what a region painted inside it reads its modules, its actor and its request from. */
const pageScope = runtimeScope<PageProps>('page')

/** Runs `paint` as the painting of the page these props are of. */
export function inPage<T>(props: PageProps, paint: () => T): T {
  return pageScope.run(props, paint)
}

/** The page being painted now, or undefined outside every page. */
export function currentPage(): PageProps | undefined {
  return pageScope.get()
}
