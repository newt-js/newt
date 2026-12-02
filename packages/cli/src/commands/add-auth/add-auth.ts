import { join }             from 'node:path'
import { relative }         from 'node:path'
// --------------------------------------------------------
import { CONTEXTS_FOLDER }  from '../../project/backend-contexts/backend-contexts'
import { backendContexts }  from '../../project/backend-contexts/backend-contexts'
import { findBackend }      from '../../project/find-backend/find-backend'
import { AUTH }             from '../../templates/auth/auth-template/auth-template'
import { authTemplate }     from '../../templates/auth/auth-template/auth-template'
import { templateVersions } from '../../templates/template-versions/template-versions'
import { defineCommand }    from '../command'

/** The contexts whose site gives no host: they answer at any host but those another context takes. */
async function contextsAtNoHost(backend: string): Promise<string[]> {
  const names = (await backendContexts(backend)).map(each => each.name).filter(name => name !== AUTH.folder)
  const atNoHost: string[] = []
  for (const name of names) {
    const site = await Bun.file(join(backend, CONTEXTS_FOLDER, name, `${name}.site.ts`)).text().catch(() => '')
    if (!/\bhost\b/.test(site.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''))) atNoHost.push(name)
  }
  return atNoHost
}

export const ADD_AUTH = defineCommand({
  name: 'add auth',
  summary: "Adds newt's auth to the backend, from @newt-js/auth: a context of sign-in in src/contexts/auth, opened as the others are",
  args: '',
  options: {
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ cwd, options }) => {
    const backend = await findBackend(cwd, options.backend)
    const versions = await templateVersions()
    const atNoHost = await contextsAtNoHost(backend)
    return {
      changes: authTemplate({ backend: relative(cwd, backend), versions }),
      nextSteps: [
        'bun install: @newt-js/auth is a dependency now',
        ...atNoHost.map(name => `${name} answers at no host, and auth takes the host of PUBLIC_URL, whose requests are then its contexts' alone: give ${name} that host in ${name}.site.ts, siteOf('${name}', { host, app: '/${name}', api: '/${name}/api' })`),
        "sign a context's people in through auth with @newt-js/auth/client: docs/newt/contexts.md#auth says how",
        'bun run dev',
      ],
    }
  },
})
