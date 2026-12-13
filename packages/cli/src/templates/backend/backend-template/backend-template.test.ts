import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { dirname }          from 'node:path'
import { join }             from 'node:path'
// --------------------------------------------------------
import type { FileChange }  from '../../../changes/apply-change/apply-change'
import { defineCommand }    from '../../../commands/command'
import { checkGenerated }   from '../../../testing/testing'
import { generate }         from '../../../testing/testing'
import { templateVersions } from '../../template-versions/template-versions'
import { backendTemplate }  from './backend-template'

const STORES = { cluster: 'memory' as const, database: 'sqlite' as const, files: 'local' as const }

const VERSIONS = { newt: '1.2.3', zod: '4.0.0', eslint: '10.0.0', bunTypes: '1.4.0', lintTypescript: 'npm:@typescript/typescript6@6.0.2', typescript: '7.0.2' }

const BACKEND_COMMAND = defineCommand({
  name: 'backend',
  summary: 'The backend template',
  run: async () => ({ changes: backendTemplate({ folder: '.', name: 'shop', port: 3000, stores: STORES, versions: await templateVersions() }) }),
})

const changeTo = (changes: FileChange[], path: string) => changes.find(change => change.path === path)

describe('backendTemplate', () => {
  test('a backend whose lint, types and tests pass, and which answers its health', async () => {
    expect(await checkGenerated(await generate(BACKEND_COMMAND))).toEqual([])
  }, 30_000)

  test('what it does to each file, in the folder given', () => {
    expect(backendTemplate({ folder: 'apps/shop', name: 'shop', port: 3000, stores: STORES, versions: VERSIONS }).map(change => `${change.action} ${change.path}`)).toEqual([
      'complete-json apps/shop/package.json',
      'create apps/shop/tsconfig.json',
      'ensure-block apps/shop/AGENTS.md',
      'create apps/shop/eslint.config.ts',
      'create apps/shop/docs/newt/README.md',
      'create apps/shop/docs/newt/modules.md',
      'create apps/shop/docs/newt/data.md',
      'create apps/shop/docs/newt/modules-together.md',
      'create apps/shop/docs/newt/http.md',
      'create apps/shop/docs/newt/pages.md',
      'create apps/shop/docs/newt/testing.md',
      'create apps/shop/docs/newt/contexts.md',
      'create apps/shop/docs/newt/lint.md',
      'create apps/shop/docs/newt/front.md',
      'create apps/shop/src/index.test.ts',
      'create apps/shop/src/contexts/contexts.ts',
      'create apps/shop/src/index.ts',
      'create apps/shop/src/auth.ts',
      'complete-env apps/shop/.env',
      'complete-env apps/shop/.env.example',
      'ensure-lines apps/shop/.gitignore',
      'ensure-lines apps/shop/CLAUDE.md',
      'remove-unchanged apps/shop/index.ts',
      'remove-json-key apps/shop/package.json',
    ])
  })

  test('on the memory cluster, leaves the platform its own; on Valkey, gives it one', () => {
    const backendTs = (cluster: 'memory' | 'valkey') => {
      const change = changeTo(backendTemplate({ folder: '.', name: 'shop', port: 3000, stores: { ...STORES, cluster }, versions: VERSIONS }), 'src/index.ts')
      return change?.action === 'create' ? change.content : ''
    }
    expect(backendTs('memory')).toContain('const platform = new Platform()\n')
    expect(backendTs('memory')).not.toContain('MemoryCluster')
    expect(backendTs('valkey')).toContain("import { ValkeyCluster } from '@newt-js/core/cluster/valkey'\n")
    expect(backendTs('valkey')).toContain("  const cluster = data === 'memory'\n    ? new MemoryCluster()\n    : new ValkeyCluster(Bun.env.VALKEY_URL)\n  const platform = new Platform({ cluster })")
  })

  test("the lint's parser stack gets TypeScript 6, whatever TypeScript the project has", () => {
    const change = changeTo(backendTemplate({ folder: '.', name: 'shop', port: 3000, stores: STORES, versions: VERSIONS }), 'package.json')
    const overrides = (change?.action === 'complete-json' ? change.values.overrides : {}) as Record<string, unknown>
    expect(overrides['@typescript-eslint/typescript-estree']).toEqual({ typescript: 'npm:@typescript/typescript6@6.0.2' })
    expect(overrides).not.toHaveProperty('typescript')
  })

  test('its package is named as told, with newt at its version and the rest at theirs', () => {
    const change = changeTo(backendTemplate({ folder: '.', name: 'shop', port: 3000, stores: STORES, versions: VERSIONS }), 'package.json')
    expect(change?.action === 'complete-json' && change.values).toMatchObject({
      name: 'shop',
      dependencies: { '@newt-js/core': '1.2.3', 'zod': '4.0.0' },
      devDependencies: { '@newt-js/cli': '1.2.3', '@newt-js/lint': '1.2.3', '@types/bun': '1.4.0', 'eslint': '10.0.0' },
    })
  })

  test('its port and the files\' variables in .env, and in .env.example without the secret', () => {
    const changes = backendTemplate({ folder: '.', name: 'shop', port: 3010, stores: STORES, versions: VERSIONS })
    const variablesOf = (path: string) => {
      const change = changeTo(changes, path)
      return change?.action === 'complete-env' ? change.variables : {}
    }
    expect(variablesOf('.env')).toEqual({ PORT: '3010', PUBLIC_URL: 'http://localhost:3010', FILES_SECRET: expect.stringMatching(/^[0-9a-f]{64}$/) })
    expect(variablesOf('.env.example')).toEqual({ PORT: '3010', PUBLIC_URL: 'http://localhost:3010', FILES_SECRET: '' })
  })

  test.each(['sqlite', 'postgres', 'mysql', 'memory'] as const)('on %s, every link of AGENTS.md and its guides leads to a file it writes, and a heading in it', database => {
    const written = new Map(backendTemplate({ folder: '.', name: 'shop', port: 3000, stores: { ...STORES, database }, versions: VERSIONS })
      .flatMap(change => change.action === 'create' && change.path.endsWith('.md') ? [[change.path, change.content] as const]
        : change.action === 'ensure-block' ? [[change.path, change.block] as const] : []))
    const slugOf = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9 -]/g, '').replaceAll(' ', '-')
    const links = [...written].flatMap(([path, content]) => [...content.matchAll(/\]\(([^)#\s]+\.md)(?:#([^)]+))?\)/g)]
      .map(([, target, anchor]) => ({ from: path, to: join(dirname(path), target!), anchor })))
    expect(links.length).toBeGreaterThan(10)
    for (const { from, to, anchor } of links) {
      expect({ from, to, written: written.has(to) }).toEqual({ from, to, written: true })
      const headings = [...written.get(to)!.matchAll(/^#+ (.+)$/gm)].map(([, heading]) => slugOf(heading!))
      if (anchor) expect({ from, to, anchor, found: headings.includes(anchor) }).toEqual({ from, to, anchor, found: true })
    }
  })
})
