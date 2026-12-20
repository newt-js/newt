import { join } from 'node:path'

export type TemplateVersions = { newt: string, zod: string, eslint: string, bunTypes: string, lintTypescript: string, typescript: string }

const MANIFEST = join(import.meta.dir, '../../../package.json')

export const PROJECT_TYPESCRIPT = '7.0.2'

export async function templateVersions(): Promise<TemplateVersions> {
  const { version, dependencies, devDependencies } = await Bun.file(MANIFEST).json() as { version: string, dependencies: Record<string, string>, devDependencies: Record<string, string> }
  return {
    newt: `^${version}`,
    zod: devDependencies.zod!,
    eslint: devDependencies.eslint!,
    bunTypes: devDependencies['@types/bun']!,
    lintTypescript: dependencies.typescript!,
    typescript: PROJECT_TYPESCRIPT,
  }
}
