/** docs/newt/front.md: a context's screens, an Angular app built apart that its context serves. */
export const FRONT_MD = `# Front: a context's apps

A context's screens are an Angular app built apart: newt serves it, and makes none. Give its context's open the
folder it is built into, or the address of its dev server (\`ng serve\`), in \`ContextBase.open\`'s \`apps\`, at a path
under its site's app path: \`apps: [{ path: '/', app }]\` for that path itself, \`{ path: '/admin', app }\` for one of
its own. Build it for that path (\`ng build --base-href\`), or its files answer 404. Files served as they are, with no
app around them, go in \`files: [{ path: '/docs', folder }]\`.

newt tells the app where it is and where its context's API is, in \`<meta name="newt:app">\` and
\`<meta name="newt:api">\`. With the server's \`development\` on, a built app's pages reload when its \`index.html\`
changes.

An app takes two packages of newt, installed and imported, never copied:

- \`@newt-js/ui\`, its components. Each has its entry point (\`import { UiButton } from '@newt-js/ui/button'\`), what
  they share is in \`@newt-js/ui/core\` (\`provideUi()\`, \`provideUiI18n()\`, \`UiDarkMode\`), and the root exports
  nothing. Its styles are one line, \`@import '@newt-js/ui/styles/nova.css';\`, with no Tailwind in the app. An app
  with Tailwind 4 imports \`@newt-js/ui/tailwind/nova.css\` after its own Tailwind instead (README of
  \`@newt-js/ui\`). The theme is \`--ui-*\` variables, set again in the app's CSS.
- \`@newt-js/angular\`, how it talks to its backend: \`siteOfPage()\` reads the meta tags, and \`main.ts\` sets
  \`Requester.baseUrl = siteOfPage().api\`. Each API client extends \`Requester\`, with its \`path\` and one method per
  request; a failed request is an \`ApiError\` (\`status\`, \`message\`, \`code\`, and \`issues\` by field), which
  \`fieldErrors(error, shown)\` puts on the fields of a form. A list's page is a \`Page<DTO>\`.

An app imports only types from its context's modules (\`import type\`, from their \`index.ts\`): never the server's code (no lint).
`
