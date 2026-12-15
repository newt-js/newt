import { $ }    from 'bun'
import { join } from 'node:path'

/** The repository's folder, where every package's folder starts. */
export const ROOT = join(import.meta.dir, '../..')

/** A published package: its folder, and the folder its build writes when what it publishes is built. */
type Package = { name: string, folder: string, built?: string }

/** The published packages, the ones others depend on first. */
export const PACKAGES: Package[] = [
  { name: '@newt-js/html', folder: 'packages/html' },
  { name: '@newt-js/core', folder: 'packages/core' },
  { name: '@newt-js/lint', folder: 'packages/lint' },
  { name: '@newt-js/client', folder: 'packages/client' },
  { name: '@newt-js/react', folder: 'packages/react' },
  { name: '@newt-js/ui-basecoat', folder: 'packages/ui-basecoat' },
  { name: '@newt-js/ui', folder: 'packages/ui', built: 'dist' },
  { name: '@newt-js/cli', folder: 'packages/cli' },
  { name: 'create-newt', folder: 'packages/create-newt' },
]

/** The folder a package is packed and published from: its own, or the one its build writes, built first. */
export async function packedFrom({ folder, built }: Package): Promise<string> {
  if (!built) return join(ROOT, folder)
  await $`bun run build`.cwd(join(ROOT, folder)).quiet()
  return join(ROOT, folder, built)
}

/** When npm got name@version, or null when it has not got it. */
export async function publishedAt(name: string, version: string): Promise<Date | null> {
  const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2F')}`)
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`npm answered ${response.status} for ${name}`)
  const { time = {} } = await response.json() as { time?: Record<string, string> }
  return time[version] ? new Date(time[version]) : null
}

/** Stops a release script, saying why. */
export function refuse(why: string): never {
  console.error(why)
  process.exit(1)
}
