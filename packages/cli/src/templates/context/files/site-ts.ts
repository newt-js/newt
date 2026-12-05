import type { ContextNames } from '../../../names/context-names/context-names'

/**
 * <ctx>.site.ts: where the context answers, in its code, where its agent sees it. Beside newt's auth, which takes the
 * host of PUBLIC_URL, it answers at that host too: a host a context takes is its contexts' alone.
 */
export function siteTs({ folder, camel }: ContextNames, besideAuth = false): string {
  if (besideAuth) {
    return `import { siteOf, type Site } from '@newt-js/core/http'

/**
 * Where ${folder} answers: its app at /${folder} and its API at /${folder}/api, at the host of PUBLIC_URL, beside auth's API.
 * A host taken by a context is theirs alone, so it answers at the same one as auth; to move it to its own, give it here.
 */
export function ${camel}Site(): Site {
  const host = new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname
  return siteOf('${folder}', { host, app: '/${folder}', api: '/${folder}/api' })
}
`
  }
  return `import { siteOf, type Site } from '@newt-js/core/http'

/**
 * Where ${folder} answers: its app at /${folder} and its API at /${folder}/api, at <CONTEXT>_HOST if .env gives one.
 * To move them, give them here: \`siteOf('${folder}', { app: '/', api: '/api' })\`.
 */
export function ${camel}Site(): Site {
  return siteOf('${folder}')
}
`
}
