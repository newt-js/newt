/**
 * Where a context answers: its app under one path and its API under another, at a host of its own or at any. Paths
 * are prefixes, '' for the root: `{ app: '', api: '/api' }` is an app at / with its API beside it.
 */
export type Site = {
  host?: string
  /** Whether it answers at every subdomain of its host too: auth, whose applications each have their own. */
  subdomains?: boolean
  app: string
  api: string
}
