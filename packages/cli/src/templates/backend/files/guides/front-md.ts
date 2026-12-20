/** docs/newt/front.md: a context's screens, a React app built apart that its context serves. */
export const FRONT_MD = `# Front: a context's apps

A context's screens are a React app built apart, by Bun: newt serves it, and makes none. Give its context's open the
folder it is built into in \`ContextBase.open\`'s \`apps\`, at a path under its site's app path:
\`apps: [{ path: '/', app }]\` for that path itself, \`{ path: '/admin', app }\` for one of its own. Build it for that
path (\`Bun.build({ entrypoints: ['index.html'], publicPath: '/admin/' })\`, and its router's \`basename\`), or its
files answer 404. Files served as they are, with no app around them, go in \`files: [{ path: '/docs', folder }]\`.

newt tells the app where it is and where its context's API is, in \`<meta name="newt:app">\` and
\`<meta name="newt:api">\`. With the server's \`development\` on, a built app's pages reload when its \`index.html\`
changes: a build that watches its folder is all its development needs, with no server of its own.

An app takes two packages of newt, installed and imported, never copied:

- \`@newt-js/ui\`, its components: shadcn's, as its command line writes them. Each has its entry point, named as
  shadcn names it (\`import { Button } from '@newt-js/ui/button'\`), and the root exports nothing. Its styles are one
  line, \`@import '@newt-js/ui/styles.css';\`, with no Tailwind in the app. An app with Tailwind 4 imports
  \`@newt-js/ui/tailwind.css\` after its own Tailwind instead (README of \`@newt-js/ui\`). The theme is shadcn's
  variables, set again in the app's CSS.
- \`@newt-js/client\`, how it talks to its backend: \`siteOfPage()\` reads the meta tags, and \`apiClient<API>(url)\`
  is a client of its context's API, typed from the type its \`<context>.api.ts\` gives (see [http.md](http.md)):
  path segments are properties, a param a call, and the method the request. A failed request is an \`ApiError\`
  (\`status\`, \`message\`, \`code\`, and \`issues\` by field), which \`fieldErrors(error, shown)\` puts on the fields of
  a form.

\`\`\`ts
// services/api/api.ts: its context's API, for the app's stores
import type { WorkApi } from '../../../work.api'
export type WorkClient = ApiClient<WorkApi>
export const workApi: WorkClient = apiClient<WorkApi>(siteOfPage().api)

// a store
const page = await workApi.notes.get({ query: { size: 20 } })       // GET /notes?size=20
const renamed = await workApi.notes(id).patch({ body: { name } })  // PATCH /notes/:id
\`\`\`

An app imports its context's API by its type alone (\`import type\`), never the server's code (no lint). Its DTOs are
derived from that client, never copied: \`Awaited<ReturnType<ReturnType<WorkClient['notes']>['get']>>\` is a note.
That type brings the backend's files into the app's compilation, which the project's tsconfig, with Bun's types,
already checks. An endpoint that answers a \`Response\` of its own is not in the client; an API of another package's
(\`@newt-js/auth\`'s) is called with a \`Requester\` written by hand, its \`path\` and one method per request, once
\`main.tsx\` sets \`Requester.baseUrl = siteOfPage().api\`.
`
