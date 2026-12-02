import type { ReactNode } from 'react'
import { BrowserRouter }  from 'react-router'

type RouterProps = {
  /** Where the backend serves the app, `/backoffice`: every route and link starts there. */
  basename: string
  children: ReactNode
}

/** The app's router, around it once: routes read the address, and every link goes through it. */
export function Router({ basename, children }: RouterProps) {
  return <BrowserRouter basename={basename || '/'}>{children}</BrowserRouter>
}
