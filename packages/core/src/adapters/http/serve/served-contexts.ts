import { HttpRouter } from '../../../application/http/router/http-router/http-router'

/** Where serve answers one of runContexts's contexts. */
export type ServedSite = {
  name: string
  /** The hosts it answers at, lower case, `*.<host>` for every subdomain of one; none, at any host no site has. */
  hosts: string[]
  /** Its app's prefix and its API's, '' for the root. */
  app: string
  api: string
  router?: HttpRouter
  /** Its app: a built folder, or a dev server's address. */
  frontend?: string
}

/** What runContexts tells serve of its contexts. */
export type ServedContexts = {
  sites: ServedSite[]
}
