import { join }                  from 'node:path'
// --------------------------------------------------------
import type { FileChange }       from '../../../commands/command'
import { contextNames }          from '../../../names/context-names/context-names'
import { CONTEXTS_FOLDER }       from '../../../project/backend-contexts/backend-contexts'
import { openingLines }          from '../../context/context-template/context-template'
import type { TemplateVersions } from '../../template-versions/template-versions'
import { AUTH_CONTEXT_TS }       from '../files/auth-context-ts'
import { AUTH_SITE_TS }          from '../files/auth-site-ts'

export const AUTH = contextNames('auth')

const RETURN_CONTEXTS = '  return ['

/** 32 random bytes in base64url: what auth encrypts the keys it signs tokens with by. */
const signingKeysSecret = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')

/** What auth reads of .env: its database and files, always SQLite and a folder, whatever the backend's, and its secret. */
function authEnv(example: boolean): Record<string, string> {
  return {
    AUTH_DATABASE: 'data/databases/auth/auth.sqlite',
    AUTH_FILES: 'data/files/auth',
    AUTH_SIGNING_KEYS_SECRET: example ? '' : signingKeysSecret(),
    // The server its emails go through; empty, `bun run dev` writes them to the console.
    SMTP_URL: '',
    EMAIL_FROM: '',
  }
}

export type AuthTemplateOptions = { backend: string, versions: TemplateVersions }

/** newt's auth in `backend`: its folder of src/contexts, which opens it from its package, its variables, and its place in contexts.ts. */
export function authTemplate({ backend, versions }: AuthTemplateOptions): FileChange[] {
  const at = (path: string) => join(backend, path)
  const folder = at(join(CONTEXTS_FOLDER, AUTH.folder))
  return [
    { action: 'create', path: join(folder, 'auth.context.ts'), content: AUTH_CONTEXT_TS },
    { action: 'create', path: join(folder, 'auth.site.ts'), content: AUTH_SITE_TS },
    { action: 'complete-json', path: at('package.json'), values: { dependencies: { '@newt-js/auth': versions.newt } } },
    { action: 'complete-env', path: at('.env'), variables: authEnv(false) },
    { action: 'complete-env', path: at('.env.example'), variables: authEnv(true) },
    {
      action: 'insert-lines',
      path: at('src/contexts/contexts.ts'),
      anchor: RETURN_CONTEXTS,
      position: 'before',
      lines: openingLines(AUTH),
      imports: [`import { ${AUTH.type}_Context } from './${AUTH.folder}/${AUTH.folder}.context'`],
    },
    { action: 'add-returned-item', path: at('src/contexts/contexts.ts'), function: 'openContexts', item: AUTH.camel },
  ]
}
