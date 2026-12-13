import { dirname }          from 'node:path'
import { join }             from 'node:path'
import { default as ts }    from 'typescript'
// --------------------------------------------------------
import type { FileChange }  from '../../changes/apply-change/apply-change'
import { pieceNames }       from '../../names/names'
import { findPages }        from '../../project/project'
import { contextPagesHead } from '../../templates/pieces/pages-tsx'
import { contextPagesTs }   from '../../templates/pieces/pages-tsx'
import { pageRoutesTs }     from '../../templates/pieces/pages-tsx'
import { pageTsx }          from '../../templates/pieces/pages-tsx'
import { templateVersions } from '../../templates/template-versions/template-versions'
import { CommandError }     from '../command'
import { defineCommand }    from '../command'
import { pageRegistration } from './pages-group'

const USAGE = 'newt add page takes the context and the page, as in newt add page ws/invoices, or newt add page ws/invoice --path /invoices/:invoiceId'

/** A page's path: `/` and more, its params as `:name`, never ending in /. */
const PATH = /^\/([a-z0-9-]+|:[a-z][A-Za-z0-9]*)?(\/([a-z0-9-]+|:[a-z][A-Za-z0-9]*))*$/

/** What a backend's pages need of it, beside newt's: the kit, and the JSX they are written in. */
const PAGES_PACKAGES = ['@newt-js/html', '@newt-js/ui-basecoat']

/** Words as a title says them: `back-office`, `Back office`. */
const titleOf = (words: string) => `${words[0]!.toUpperCase()}${words.slice(1).replaceAll('-', ' ')}`

/**
 * The spec of one of newt's packages, as the backend gives `@newt-js/core` its own: a range or `workspace:` as it is;
 * `link:@newt-js/core`, `npm:@newt-js/core@…` and a folder `…/core` with its name in place of core's. One it cannot say
 * for another package, a tarball, a folder of another name, a git or https address: newt's own, `fallback`.
 */
function specLike(core: string, name: string, fallback: string): string {
  if (core.includes('@newt-js/core')) return core.replace('@newt-js/core', name)
  if (/^(file|link|portal):(.*\/)?core\/?$/.test(core)) return core.replace(/core\/?$/, name.slice('@newt-js/'.length))
  return /^(workspace:|[~^<>=*]|v?\d|latest$)/.test(core) ? core : fallback
}

/** Whether an include pattern of a tsconfig takes .tsx files: `**\/*.tsx`, `**\/*.{ts,tsx}`, `**\/*`, `src`. */
const takesTsx = (pattern: unknown) => typeof pattern === 'string' && (/tsx/.test(pattern) || !/\.[^/]*$/.test(pattern) || pattern.endsWith('.*'))

/** A backend, made to take pages as far as it does not: what it changes, and what it leaves for its owner to see to. */
type ForPages = { changes: FileChange[], warnings: string[] }

/**
 * The kit and the JSX in its package.json, at the spec it gives `@newt-js/core`, in order; its tsconfig.json compiling
 * JSX as `react-jsx` when it says no JSX at all, and taking .tsx where its own `include` does not. Each page says its
 * JSX is `@newt-js/html`'s, so the backend's own, a React app's, stays as it is.
 */
async function backendForPages(cwd: string, backend: string): Promise<ForPages> {
  const manifest = join(backend, 'package.json')
  const { dependencies = {}, devDependencies = {} } = await Bun.file(join(cwd, manifest)).json().catch(() => ({})) as Record<string, Record<string, string> | undefined>
  const lacking = PAGES_PACKAGES.filter(name => dependencies[name] === undefined && devDependencies[name] === undefined)
  const { newt } = await templateVersions()
  const core = dependencies['@newt-js/core'] ?? devDependencies['@newt-js/core'] ?? newt
  const changes: FileChange[] = lacking.length === 0 ? [] : [{ action: 'complete-json', path: manifest, values: { dependencies: Object.fromEntries(lacking.map(name => [name, specLike(core, name, newt)])) }, sorted: true }]
  const warnings: string[] = []
  const tsconfig = join(backend, 'tsconfig.json')
  const file = join(cwd, tsconfig)
  const own = ts.readConfigFile(file, ts.sys.readFile)
  if (own.error) return { changes, warnings }
  // Its own include, before parsing it adds what it extends.
  const { include } = own.config as { include?: unknown }
  // Its JSX as it compiles it, from what it extends too.
  const { jsx, jsxImportSource } = ts.parseJsonConfigFileContent(own.config, ts.sys, dirname(file), undefined, file).options
  if (jsxImportSource !== undefined && jsxImportSource !== 'react') {
    warnings.push(`${tsconfig} sets jsxImportSource to ${jsxImportSource}, which every .tsx without a pragma of its own takes: take it out; pages say theirs, /** @jsxImportSource @newt-js/html */, and a React app takes React's`)
  }
  if (jsx === undefined) changes.push({ action: 'complete-json', path: tsconfig, values: { compilerOptions: { jsx: 'react-jsx' } } })
  else if (jsx !== ts.JsxEmit.ReactJSX && jsx !== ts.JsxEmit.ReactJSXDev) {
    warnings.push(`${tsconfig} compiles JSX as ${ts.JsxEmit[jsx]}: pages need react-jsx, with their /** @jsxImportSource @newt-js/html */; newt left it as it is`)
  }
  if (Array.isArray(include) && !include.some(takesTsx)) changes.push({ action: 'complete-json', path: tsconfig, values: { include: ['**/*.tsx'] } })
  return { changes, warnings }
}

/**
 * How to link to a page: a template of its whole path, its site's app path in it, when its context's file writes that
 * as it is; else of its path, under that one, which `siteOf` puts at /<context> unless .env says otherwise.
 */
export function linkStep(context: string, site: string | undefined, path: string): string {
  const template = (whole: string) => `\`${whole.replace(/:(\w+)/g, (_, name: string) => `\${${name}}`)}\``
  if (site === undefined) {
    const env = context.replaceAll('-', '_').toUpperCase()
    return `link to it with its path as a string under its site's app path, which newt cannot read here (siteOf's is /${context} unless ${env}_HOST or ${env}_APP say otherwise): ${template(path)}`
  }
  return `link to it with its whole path as a string, its site's app path in it: ${template(path === '/' ? site || '/' : `${site}${path}`)}`
}

export const ADD_PAGE = defineCommand({
  name: 'add page',
  summary: 'Adds a page to a context\'s pages: its folder, its page and its routes, registered at its path, composed of the kit',
  args: '<context>/<page>',
  options: {
    path: { type: 'string', value: 'path', description: 'Its path under its pages\' prefix, its params as :name; /<page> by default' },
    title: { type: 'string', value: 'title', description: 'Its title, as its card says it; its folder\'s words by default' },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, ...rest] = args
    if (rest.length > 0) throw new CommandError(USAGE)
    const found = await findPages(given, cwd, options.backend, USAGE)
    const { pages, segments } = found
    if (segments.length !== 1) throw new CommandError(USAGE)
    const page = pieceNames(segments[0]!, 'a page')
    const path = options.path ?? `/${page.folder}`
    if (!PATH.test(path)) throw new CommandError(`'${path}' cannot be a page's path: / and lowercase words or :params, as /invoices/:invoiceId, never ending in /`)
    const context = pieceNames(found.context, 'a context')
    const register = `register${context.type}Pages`
    const backend = await backendForPages(cwd, found.backendFolder)
    const installs = backend.changes.some(change => change.path.endsWith('package.json'))
    const routes = `./${page.folder}/${page.folder}.page.routes`
    const contextCode = await Bun.file(join(cwd, found.contextFile)).text()
    const registered = found.wired && new RegExp(`\\b${register}\\(`).test(contextCode)
    const pagesCode = await Bun.file(join(cwd, found.pagesFile)).text().catch(() => '')
    const registration = pageRegistration(pagesCode, register, `register${page.type}Page`, path, found.pagesFile)
    return {
      changes: [
        ...backend.changes,
        { action: 'create', path: join(pages, page.folder, `${page.folder}.page.tsx`), content: pageTsx(page, options.title ?? titleOf(page.words)) },
        { action: 'create', path: join(pages, page.folder, `${page.folder}.page.routes.ts`), content: pageRoutesTs(page) },
        { action: 'create', path: found.pagesFile, content: contextPagesTs(context) },
        {
          action: 'insert-lines',
          path: found.pagesFile,
          anchor: contextPagesHead(context),
          position: 'end',
          lines: [registration.line],
          imports: [`import { register${page.type}Page } from '${routes}'`],
        },
        ...registered ? [] : [{ action: 'wire-pages' as const, path: found.contextFile, register, from: `./pages/${found.context}.pages` }],
      ],
      warnings: [...backend.warnings, ...registration.warning === undefined ? [] : [registration.warning]],
      nextSteps: [
        ...installs ? ['bun install: the kit and the JSX its pages are written in'] : [],
        'compose it of the kit\'s components: @newt-js/ui-basecoat, never HTML nor styles of its own',
        `what it shows that changes on its own, newt add region ${found.context}/${page.folder}/<region>; what it changes, newt add action ${found.context}/${page.folder}/<action> --calls <module>.<useCase>`,
        registration.guardedBy === undefined
          ? `who may see it, if not anyone: a guard, its group's middleware, in ${found.pagesFile}: router.group('${path === '/' ? '' : path}', { middleware: guard(…) })`
          : `it is behind the guard of ${registration.guardedBy}, as the other pages, in ${found.pagesFile}`,
        linkStep(found.context, found.siteApp, path),
        ...found.wired || found.authenticates ? [] : [`give its pages who asks: pagesAt's authenticate, in ${found.contextFile}, as its API knows them`],
      ],
    }
  },
})
