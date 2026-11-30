import type { ContextNames } from '../../../names/context-names/context-names'

/** <ctx>.site.ts: where the context answers, in its code, where its agent sees it. */
export function siteTs({ folder, camel }: ContextNames): string {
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
