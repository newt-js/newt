/** Where an app is and where its API is: '' is the root. */
export type PageSite = { app: string, api: string }

/**
 * Where the app of this page is, and its API, as the backend says in it: `<meta name="newt:app">` and
 * `<meta name="newt:api">`. Without them, the root and /api.
 */
export function siteOfPage(page: Pick<Document, 'querySelector'> = document): PageSite {
  const meta = (name: string) => page.querySelector(`meta[name="newt:${name}"]`)?.getAttribute('content') ?? null
  return { app: meta('app') ?? '', api: meta('api') ?? '/api' }
}
