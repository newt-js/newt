import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { join }             from 'node:path'
// --------------------------------------------------------
import { UTILS_INDEX_TS }   from '../../testing/testing'
import { checkGenerated }   from '../../testing/testing'
import { emptyFolder }      from '../../testing/testing'
import { freePorts }        from '../../testing/testing'
import { generate }         from '../../testing/testing'
import { linkDependencies } from '../../testing/testing'
import { monorepoProject }  from '../../testing/testing'
import { run }              from '../../testing/testing'
import { INIT }             from '../init/init'
import { ADD_BACKEND }      from './add-backend'

async function healthOn(port: number): Promise<number> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const status = await fetch(`http://localhost:${port}/health-check`).then(response => response.status, () => null)
    if (status !== null) return status
    await Bun.sleep(100)
  }
  return 0
}

describe('newt add backend', () => {
  test('in a monorepo newt did not make, adds a backend whose lint, types and tests pass, and leaves the rest', async () => {
    const root = await monorepoProject()
    const output = await run(ADD_BACKEND, ['apps/api'], root)
    expect(output.code).toBe(0)
    expect((await Bun.file(join(root, 'package.json')).json()).workspaces).toEqual(['packages/*', 'apps/*'])
    expect((await Bun.file(join(root, 'apps/api/package.json')).json()).name).toBe('api')
    expect(await Bun.file(join(root, 'packages/utils/index.ts')).text()).toBe(UTILS_INDEX_TS)
    expect(await checkGenerated(join(root, 'apps/api'))).toEqual([])
  }, 30_000)

  test('leaves the workspaces alone when they already take the folder', async () => {
    const root = await monorepoProject(['apps/*'])
    const before = await Bun.file(join(root, 'package.json')).json() as { workspaces: string[] }
    await run(ADD_BACKEND, ['apps/api'], root)
    expect((await Bun.file(join(root, 'package.json')).json() as { workspaces: string[] }).workspaces).toEqual(before.workspaces)
  })

  test("the root depends on newt's cli, so bunx newt runs it there", async () => {
    const root = await monorepoProject(['apps/*'])
    await run(ADD_BACKEND, ['apps/api'], root)
    expect((await Bun.file(join(root, 'package.json')).json() as { devDependencies: Record<string, string> }).devDependencies).toHaveProperty('@newt-js/cli')
  })

  test('in a monorepo made by newt init --monorepo, its workspaces already take apps/', async () => {
    const root = join(await generate(INIT, ['shop', '--monorepo']), 'shop')
    const report = JSON.parse((await run(ADD_BACKEND, ['apps/web', '--port', '3010', '--json'], root)).text) as { files: { path: string, status: string }[] }
    expect(report.files.find(file => file.path === 'package.json')?.status).toBe('skipped')
    expect(await Bun.file(join(root, 'apps/web/.env')).text()).toStartWith('PORT=3010\n')
  })

  test('each backend added takes a port of its own, and they run at once', async () => {
    const root = await monorepoProject()
    const port = freePorts([10])
    await run(ADD_BACKEND, ['apps/orders', '--port', String(port)], root)
    await run(ADD_BACKEND, ['apps/billing'], root)
    expect(await Bun.file(join(root, 'apps/billing/.env')).text()).toStartWith(`PORT=${port + 10}\n`)
    const backends = await Promise.all(['apps/orders', 'apps/billing'].map(async folder => {
      await linkDependencies(join(root, folder))
      return Bun.spawn([process.execPath, 'src/index.ts'], { cwd: join(root, folder), stdout: 'ignore', stderr: 'ignore' })
    }))
    try {
      for (const each of [port, port + 10]) {
        expect(await healthOn(each)).toBe(200)
      }
    } finally {
      for (const backend of backends) backend.kill()
    }
  }, 30_000)

  test('warns when the port told is another backend\'s', async () => {
    const root = await monorepoProject()
    await run(ADD_BACKEND, ['apps/orders'], root)
    const report = JSON.parse((await run(ADD_BACKEND, ['apps/billing', '--port', '3000', '--json'], root)).text) as { warnings: string[] }
    expect(report.warnings).toEqual(["Port 3000 is also apps/orders's: give one of them another PORT in its .env, or a request may reach either"])
  })

  test('works from any folder inside the monorepo', async () => {
    const root = await monorepoProject()
    expect((await run(ADD_BACKEND, ['../../apps/api'], join(root, 'packages/utils'))).code).toBe(0)
    expect((await Bun.file(join(root, 'package.json')).json()).workspaces).toEqual(['packages/*', 'apps/*'])
    expect(await Bun.file(join(root, 'apps/api/src/index.ts')).exists()).toBe(true)
  })

  test('run again, it changes nothing', async () => {
    const root = await monorepoProject()
    await run(ADD_BACKEND, ['apps/api'], root)
    const again = JSON.parse((await run(ADD_BACKEND, ['apps/api', '--json'], root)).text) as { files: { status: string }[] }
    expect(again.files.filter(file => file.status !== 'skipped')).toEqual([])
  })

  test('says what to do next', async () => {
    const root = await monorepoProject()
    expect((await run(ADD_BACKEND, ['apps/api', '--dry-run'], root)).text).toEndWith('Next steps:\n  bun install\n  cd apps/api\n  bun run dev')
    expect((await run(ADD_BACKEND, ['../../apps/api', '--dry-run'], join(root, 'packages/utils'))).text).toEndWith('Next steps:\n  cd ../..\n  bun install\n  cd apps/api\n  bun run dev')
  })

  test('outside a monorepo, says to use newt init', async () => {
    const output = await run(ADD_BACKEND, ['api'], emptyFolder())
    expect(output).toEqual({ code: 1, text: 'This is not a monorepo: no package.json with workspaces here or above. For a backend alone, newt init <name>', json: false })
  })

  test('refuses a folder outside the monorepo, or its root', async () => {
    const root = await monorepoProject()
    expect((await run(ADD_BACKEND, ['../elsewhere'], root)).text).toEndWith(`is not inside the monorepo at ${root}`)
    expect((await run(ADD_BACKEND, ['.'], root)).code).toBe(1)
  })

  test('refuses a folder whose name cannot name a backend', async () => {
    const root = await monorepoProject()
    expect((await run(ADD_BACKEND, ['apps/My Api'], root)).text).toBe("'My Api' cannot name a folder and a package: use lowercase letters, digits and - . _ ~, as in 'my-api'")
  })

  test('refuses a folder named as another package of the monorepo', async () => {
    const root = await monorepoProject(['apps/*', 'services/*'])
    await run(ADD_BACKEND, ['apps/api'], root)
    expect((await run(ADD_BACKEND, ['services/api'], root)).text).toBe('apps/api is named api already, and two packages of a monorepo never share a name: put the backend in a folder of another name')
  })

  test("refuses a folder that is another package, and not a backend", async () => {
    const root = await monorepoProject()
    expect((await run(ADD_BACKEND, ['packages/utils'], root)).text).toBe('packages/utils is a package already, and not a newt backend: put the backend in a folder of its own')
    await Bun.write(join(root, 'apps/shared/package.json'), JSON.stringify({ name: 'shared', dependencies: { '@newt-js/core': '*' } }))
    await Bun.write(join(root, 'apps/shared/src/index.ts'), 'export {}\n')
    expect((await run(ADD_BACKEND, ['apps/shared', '--dry-run'], root)).text).toBe('apps/shared is a package already, and not a newt backend: put the backend in a folder of its own')
  })

  test('refuses a folder in node_modules, or one that holds a workspace', async () => {
    const root = await monorepoProject(['apps/**', '!apps/legacy'])
    await run(ADD_BACKEND, ['apps/one'], root)
    expect((await run(ADD_BACKEND, ['node_modules/x'], root)).text).toBe('node_modules/x is in node_modules, where bun install puts packages: put the backend in a folder of its own, as apps/api')
    expect((await run(ADD_BACKEND, ['apps'], root)).text).toBe('apps holds the workspace apps/one: put the backend in a folder of its own beside it')
  })

  test('a dependency in a workspace, or a folder a ! pattern leaves out, is no workspace', async () => {
    const root = await monorepoProject(['apps/**', '!apps/legacy'])
    await run(ADD_BACKEND, ['apps/one'], root)
    await Bun.write(join(root, 'apps/one/node_modules/zod/package.json'), JSON.stringify({ name: 'zod' }))
    await Bun.write(join(root, 'apps/legacy/package.json'), JSON.stringify({ name: 'two' }))
    expect((await run(ADD_BACKEND, ['apps/zod'], root)).code).toBe(0)
    expect((await run(ADD_BACKEND, ['apps/two'], root)).code).toBe(0)
  })

  test('takes one folder', async () => {
    const root = await monorepoProject()
    expect((await run(ADD_BACKEND, [], root)).text).toBe('newt add backend takes the folder of the backend, as in newt add backend apps/api')
    expect((await run(ADD_BACKEND, ['a', 'b'], root)).code).toBe(1)
  })

  test('adds to the workspaces the parent of the folder, or the folder right under the root, in the shape they have', async () => {
    const workspaces = async (root: string) => (await Bun.file(join(root, 'package.json')).json() as { workspaces: unknown }).workspaces
    const listed = await monorepoProject()
    await run(ADD_BACKEND, ['api'], listed)
    expect(await workspaces(listed)).toEqual(['packages/*', 'api'])
    const packages = await monorepoProject({ packages: ['libs/*'] })
    await run(ADD_BACKEND, ['apps/api'], packages)
    expect(await workspaces(packages)).toEqual({ packages: ['libs/*', 'apps/*'] })
  })

  test('takes a folder any pattern takes as it is, and refuses one a ! pattern leaves out', async () => {
    for (const pattern of ['apps/api', 'apps/*/', './apps/*']) {
      const root = await monorepoProject([pattern])
      await run(ADD_BACKEND, ['apps/api'], root)
      expect((await Bun.file(join(root, 'package.json')).json() as { workspaces: string[] }).workspaces).toEqual([pattern])
    }
    const root = await monorepoProject(['apps/*', '!apps/legacy'])
    expect((await run(ADD_BACKEND, ['apps/legacy'], root)).text).toBe('The workspaces of package.json leave apps/legacy out with a ! pattern: take it out to add the backend there')
  })

  test("takes the port after the highest of the workspaces' .env, .env.local and .env.example", async () => {
    const root = await monorepoProject(['apps/*', 'packages/*'])
    await Bun.write(join(root, 'apps/web/.env.example'), 'PORT=3010 # web\n')
    await Bun.write(join(root, 'apps/admin/.env'), 'export PORT="4310"\n')
    await Bun.write(join(root, 'apps/docs/.env'), 'TITLE=docs\n')
    await run(ADD_BACKEND, ['apps/api'], root)
    expect(await Bun.file(join(root, 'apps/api/.env')).text()).toStartWith('PORT=4320\n')
    const report = JSON.parse((await run(ADD_BACKEND, ['apps/billing', '--port', '3010', '--json'], root)).text) as { warnings: string[] }
    expect(report.warnings).toEqual(["Port 3010 is also apps/web's: give one of them another PORT in its .env, or a request may reach either"])
  })
})
