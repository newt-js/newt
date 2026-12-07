import { TSESLint }   from '@typescript-eslint/utils'
import { posix }      from 'node:path'
// --------------------------------------------------------
import { isTypeOnly } from '../../ast/ast'
import { appPlaceOf } from '../../paths/paths'

/** What an app's root holds: its start, and one folder for each kind of piece. */
const ROOT_FILES = new Set(['main.tsx', 'app.tsx', 'app.routes.tsx', 'base.ts'])

const ROOT_FOLDERS = new Set(['components', 'services', 'guards', 'pages', 'features'])

/** The folders whose pieces live each in a folder of their own, named as it: `features/clients/clients-list.tsx`. */
const NAMED = new Set(['services', 'pages', 'features', 'components'])

/**
 * What components/ holds, one folder for each kind: ui/ looks its own way, blocks/ and layouts/ compose the kit and
 * ui/. Each kind reaches only those it may: ui/ none, blocks/ and layouts/ ui/ alone.
 */
const KINDS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['ui', new Set<string>()],
  ['blocks', new Set(['ui'])],
  ['layouts', new Set(['ui'])],
])

const KIND_LIST = 'ui/, blocks/ and layouts/'

/** What holds state or talks to the backend: never in pages/. */
const STATEFUL = /\.(service|state|api)\.ts$/

/** Who may reach Requester: an api file, and main.tsx, which sets where requests go when the app starts. */
const REQUESTS = /\.api\.ts$|^main\.tsx$/

const ROOT_LIST = 'main.tsx, app.tsx, app.routes.tsx, base.ts and the folders components/, services/, guards/, pages/ and features/'

/** A file's name before its first dot: `clients-list` of `clients-list.service.ts`. */
const stem = (file: string) => file.slice(0, file.indexOf('.') === -1 ? undefined : file.indexOf('.'))

/** The feature a path of the app is in: `clients` of `features/clients/clients.tsx`, or `null`. */
const featureOf = (path: string) => /^features\/([^/]+)/.exec(path)?.[1] ?? null

/** The kind of component a path of the app is in: `ui` of `components/ui/date-picker/date-picker.tsx`, or `null`. */
const kindOf = (path: string) => /^components\/([^/]+)\//.exec(path)?.[1] ?? null

const isPrefixed = (name: string, folder: string) => name === folder || name.startsWith(`${folder}-`)

/** A component: it lives in a folder of its own, so that it splits by adding a file beside it, never by moving. */
const COMPONENT = /\.tsx$/

/**
 * A context's app keeps each thing in its place: at its root, its start and a folder per kind of piece; in
 * features/, pages/, services/ and each kind of components/ (ui/, blocks/, layouts/), a folder per piece, whose
 * files and folders are named after it, and a folder of its own for every component, its parts inside it; pages/
 * holds no state; only an api file talks to the backend (and main.tsx says where); a feature is reached only
 * lazily; ui/ reaches no other kind of components/, and blocks/ and layouts/ only ui/.
 */
export const appFiles: TSESLint.RuleModule<'root' | 'kind' | 'kinds' | 'loose' | 'prefix' | 'own' | 'pages' | 'requester' | 'feature' | 'lazy', [{ folder: string }]> = {
  defaultOptions: [{ folder: 'src/contexts' }],
  meta: {
    type: 'problem',
    docs: { description: "A context's app keeps each thing in its place, named after where it lives." },
    messages: {
      root: "'{{inside}}' is not a place of {{context}}'s app: its root holds " + ROOT_LIST + '.',
      kind: "'{{inside}}' is not a kind of {{context}}'s components: components/ holds " + KIND_LIST + ': ui/ for what looks its own way (the last resort, with a person\'s approval), blocks/ for what is reused, made of the kit and ui/, layouts/ for the structures of screens.',
      kinds: "'{{inside}}' imports components/{{other}}/: {{kind}}/ reaches {{allowed}}. Compose it where both meet, in a feature or a page.",
      loose: "'{{inside}}' sits loose in {{top}}/: {{top}}/ holds a folder for each, `{{top}}/<name>/<name>.tsx`.",
      prefix: "'{{name}}' is in {{folder}}/: name it {{folder}} or {{folder}}-<part>, so where it lives is in its name.",
      own: "'{{inside}}' is a component beside {{folder}}: each one lives in a folder of its own, `{{name}}/{{name}}.tsx`, and its parts inside it, so that it splits by adding a file, never by moving it.",
      pages: "'{{inside}}' holds state or talks to the backend: pages/ is the frame and the errors alone (shell, not-found); what shows the business is a feature, in features/.",
      feature: "'{{inside}}' imports the feature {{other}}: a feature never reaches into another. Let an event on the EventBus tell it, or move what both need to components/ or services/.",
      lazy: "'{{inside}}' imports the feature {{other}} as it starts: a feature is downloaded only when it is opened, so app.routes.tsx reaches it with lazy(() => import('./features/{{other}}/{{other}}')).",
      requester: 'Only an api file (`<name>.api.ts`, beside its service) talks to the backend: extend Requester there. main.tsx alone sets where requests go.',
    },
    schema: [{ type: 'object', properties: { folder: { type: 'string' } }, required: ['folder'], additionalProperties: false }],
  },
  create(context) {
    const [{ folder }] = context.options
    const place = appPlaceOf(context, folder)
    if (!place) return {}
    const { inside } = place
    const segments = inside.split('/')
    const [top = ''] = segments
    const file = segments.at(-1) ?? ''
    const mayRequest = REQUESTS.test(inside)
    return {
      Program(node) {
        const data = { inside, context: place.context, top }
        if (segments.length === 1) {
          if (!ROOT_FILES.has(file)) context.report({ node, messageId: 'root', data })
          return
        }
        if (!ROOT_FOLDERS.has(top)) return context.report({ node, messageId: 'root', data })
        if (top === 'pages' && STATEFUL.test(file)) context.report({ node, messageId: 'pages', data })
        if (!NAMED.has(top)) return
        // In components/, the pieces are one folder down, in their kind: components/ui/date-picker/date-picker.tsx.
        const depth = top === 'components' ? 2 : 1
        if (top === 'components' && (segments.length === 2 || !KINDS.has(segments[1] ?? ''))) {
          return context.report({ node, messageId: 'kind', data })
        }
        const area = segments.slice(0, depth).join('/')
        if (segments.length === depth + 1) return context.report({ node, messageId: 'loose', data: { ...data, top: area } })
        // Below the piece's folder, every folder and file is named after the folder it is in.
        for (let index = depth + 1; index < segments.length; index++) {
          const parent = segments[index - 1] ?? ''
          const name = index === segments.length - 1 ? stem(file) : segments[index] ?? ''
          if (!isPrefixed(name, parent)) context.report({ node, messageId: 'prefix', data: { name, folder: parent } })
        }
        const folderOf = segments.at(-2) ?? ''
        if (COMPONENT.test(file) && stem(file) !== folderOf) {
          context.report({ node, messageId: 'own', data: { inside, folder: folderOf, name: stem(file) } })
        }
      },
      ImportDeclaration(node) {
        const kind = kindOf(inside)
        const reached = node.source.value.startsWith('.') ? kindOf(posix.join(posix.dirname(inside), node.source.value)) : null
        const allowed = kind === null ? undefined : KINDS.get(kind)
        if (allowed && reached !== null && reached !== kind && !allowed.has(reached)) {
          const may = [...allowed].map(each => `${each}/`).join(', ')
          context.report({ node, messageId: 'kinds', data: { inside, other: reached, kind, allowed: may ? `the kit and ${may} alone` : 'the kit alone' } })
        }
        const other = featureOf(posix.join(posix.dirname(inside), node.source.value))
        if (top === 'features' && node.source.value.startsWith('.') && other !== null && other !== segments[1]) {
          context.report({ node, messageId: 'feature', data: { inside, other } })
        }
        if (top !== 'features' && node.source.value.startsWith('.') && other !== null && node.importKind !== 'type') {
          context.report({ node, messageId: 'lazy', data: { inside, other } })
        }
        if (mayRequest || node.source.value !== '@newt-js/client' || isTypeOnly(node.source)) return
        for (const specifier of node.specifiers) {
          const imported = specifier.type === 'ImportSpecifier' && specifier.imported.type === 'Identifier' ? specifier.imported.name : null
          const typeOnly = specifier.type === 'ImportSpecifier' && specifier.importKind === 'type'
          if (imported === 'Requester' && !typeOnly) context.report({ node: specifier, messageId: 'requester' })
        }
      },
    }
  },
}
