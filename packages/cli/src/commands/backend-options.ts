import { join }            from 'node:path'
// --------------------------------------------------------
import { CLUSTERS }        from '../templates/backend/clusters'
import { STORE_DATABASES } from '../templates/stores/store-databases'
import { STORE_FILES }     from '../templates/stores/store-files'
import type { Stores }     from '../templates/stores/stores'
import { CommandError }    from './command'

export const DEFAULT_PORT = 3000

const MAX_PORT = 65535

const DEFAULTS = { cluster: 'memory', database: 'sqlite', files: 'local' } as const satisfies Stores

/** ESLint reads these before eslint.config.ts, and so would never run newt's lint. */
const OTHER_ESLINT_CONFIGS = ['eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs', 'eslint.config.mts', 'eslint.config.cts']

/** The options of newt init and newt add backend: how the backend serves, and what its contexts keep their data in. */
export const BACKEND_OPTIONS = {
  port: { type: 'string', value: 'port', description: `The port it serves on, ${DEFAULT_PORT} by default` },
  db: { type: 'string', value: 'database', description: `Its contexts' databases, one each: ${Object.keys(STORE_DATABASES).join(', ')}, ${DEFAULTS.database} by default` },
  files: { type: 'string', value: 'storage', description: `Where its contexts keep files: ${Object.keys(STORE_FILES).join(', ')}, ${DEFAULTS.files} by default` },
  cluster: { type: 'string', value: 'cluster', description: `What its instances share: ${Object.keys(CLUSTERS).join(' or ')}, ${DEFAULTS.cluster} by default` },
} as const

export function portOf(given: string | undefined): number {
  if (given === undefined) return DEFAULT_PORT
  const port = Number(given)
  if (!/^\d+$/.test(given) || port < 1 || port > MAX_PORT) {
    throw new CommandError(`'${given}' is not a port: give a number from 1 to ${MAX_PORT}`)
  }
  return port
}

function kindOf<K extends string>(given: string | undefined, kinds: Record<K, unknown>, fallback: K, what: string, separator = ', '): K {
  if (given === undefined) return fallback
  if (!Object.hasOwn(kinds, given)) {
    throw new CommandError(`'${given}' is not ${what}: ${Object.keys(kinds).join(separator)}`)
  }
  return given as K
}

export function storesOf(given: { cluster?: string | undefined, db?: string | undefined, files?: string | undefined }): Stores {
  return {
    cluster: kindOf(given.cluster, CLUSTERS, DEFAULTS.cluster, 'a cluster', ' or '),
    database: kindOf(given.db, STORE_DATABASES, DEFAULTS.database, 'a database'),
    files: kindOf(given.files, STORE_FILES, DEFAULTS.files, 'a storage for files'),
  }
}

/** A warning for each ESLint config of the backend's folder that ESLint reads instead of eslint.config.ts; `shown` is that folder as the user gave it. */
export async function eslintWarnings(folder: string, shown: string): Promise<string[]> {
  const warnings: string[] = []
  for (const other of OTHER_ESLINT_CONFIGS) {
    if (await Bun.file(join(folder, other)).exists()) {
      warnings.push(`${join(shown, other)} is there too, and ESLint reads it instead of eslint.config.ts: newt's lint does not run until it goes`)
    }
  }
  return warnings
}
