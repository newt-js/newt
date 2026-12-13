import type { ReadonlySignal } from '@newt-js/client'
import type { ReactNode }      from 'react'
import { useCallback }         from 'react'
import { BrowserRouter }       from 'react-router'
import { Navigate }            from 'react-router'
import { Outlet }              from 'react-router'
import { useLocation }         from 'react-router'
import { useSearchParams }     from 'react-router'
// --------------------------------------------------------
import { useValue }            from './use-value'

type RouterProps = {
  /** Where the backend serves the app, `/backoffice`: every route and link starts there. */
  basename: string
  children: ReactNode
}

/** The app's router, around it once: routes read the address, and every link goes through it. */
export function Router({ basename, children }: RouterProps) {
  return <BrowserRouter basename={basename || '/'}>{children}</BrowserRouter>
}

type GuardProps = {
  /** Whether the routes inside may be seen: `true` lets them through, `false` sends away, `null` is not known yet. */
  allows: ReadonlySignal<boolean | null>
  /** Where to send a person who may not see them: the sign-in, or a page that says why. */
  otherwise: string
}

/**
 * A layout route that keeps the routes inside it for those it allows: `<Route element={<Guard allows={...}
 * otherwise="/sign-in" />}>`. Who is sent away carries `?next=` with where they were going, to come back after.
 * Until it is known, nothing shows. It hides pages; the backend is what refuses the data.
 */
export function Guard({ allows, otherwise }: GuardProps) {
  const allowed = useValue(allows)
  const { pathname, search } = useLocation()
  if (allowed === null) return null
  if (allowed) return <Outlet />
  const next = new URLSearchParams({ next: `${pathname}${search}` })
  return <Navigate to={`${otherwise}?${next}`} replace />
}

/**
 * One query param of the address, and how to change it: `useQueryParam('status')` on `/clients?status=active`
 * is `'active'`. What a person chose to look at (a tab, a filter, a page, a search) lives in the address, so it
 * can be shared, kept as a bookmark and gone back to. `null`, or an empty value, takes the param out.
 */
export function useQueryParam(name: string): [string | null, (value: string | null) => void] {
  const [params, setParams] = useSearchParams()
  const set = useCallback((value: string | null) => {
    setParams(current => {
      const next = new URLSearchParams(current)
      if (value === null || value === '') next.delete(name)
      else next.set(name, value)
      return next
    })
  }, [name, setParams])
  return [params.get(name), set]
}
