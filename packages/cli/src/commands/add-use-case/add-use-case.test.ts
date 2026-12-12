import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { join }           from 'node:path'
// --------------------------------------------------------
import { runCommand }     from '../../run/run-command/run-command'
import { checkGenerated } from '../../testing/check-generated/check-generated'
import { ORDER_MODULE }   from '../../testing/module-project/module-project'
import { moduleProject }  from '../../testing/module-project/module-project'
import { ADD_USE_CASE }   from './add-use-case'

const addUseCase = (args: string[], cwd: string) => runCommand(ADD_USE_CASE, args, { cwd, ask: null })

const read = (backend: string, file: string) => Bun.file(join(backend, ORDER_MODULE, file)).text()

describe('newt add use-case', () => {
  test('a use case, its input and its test, in a module whose lint, types and tests pass', async () => {
    const backend = await moduleProject()
    expect((await addUseCase(['sales/order', 'mark-paid'], backend)).code).toBe(0)
    expect(await read(backend, 'order.module.ts')).toContain('  @UseCase()\n  async markPaid(input: OrderMarkPaidInput): Promise<OrderDTO> {')
    expect(await read(backend, 'order.contract.ts')).toContain('export const OrderMarkPaidInput = z.object({\n  id: OrderFields.shape.id,\n})\nexport type OrderMarkPaidInput = z.input<typeof OrderMarkPaidInput>\n\nexport const OrderFilter')
    expect(await read(backend, 'order.module.test.ts')).toContain("test('markPaid reads the order by its id and tells it'")
    expect(await read(backend, 'index.ts')).toMatch(/export type \{ OrderMarkPaidInput \}\s+from '\.\/order\.contract'/)
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('two use cases, one after the other', async () => {
    const backend = await moduleProject()
    await addUseCase(['sales/order', 'mark-paid'], backend)
    await addUseCase(['sales/order', 'cancel'], backend)
    expect(await read(backend, 'order.module.ts')).toMatch(/async markPaid[\s\S]*async cancel/)
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('run again, it changes nothing', async () => {
    const backend = await moduleProject()
    await addUseCase(['sales/order', 'cancel'], backend)
    const again = JSON.parse((await addUseCase(['sales/order', 'cancel', '--json'], backend)).text) as { files: { status: string }[] }
    expect(again.files.filter(file => file.status !== 'skipped')).toEqual([])
  })

  test('refuses the names of the reads the lint shapes', async () => {
    expect((await addUseCase(['sales/order', 'find'], await moduleProject())).text).toStartWith('find is one of the reads')
  })

  test('refuses, before writing anything, a name the module or its contract has already', async () => {
    const backend = await moduleProject()
    const refusals: [string, string][] = [
      ['create', 'Order_Module has create already'],
      ['constructor', "'constructor' cannot name a use case"],
      ['on', "'on' cannot name a use case"],
      ['deps', "'deps' cannot name a use case"],
      ['repository', 'Order_Module has repository already'],
      ['use-case-runner', "'use-case-runner' cannot name a use case"],
      ['archive', "'archive' cannot name a use case: order.contract.ts has OrderArchiveInput already"],
    ]
    const contract = join(backend, ORDER_MODULE, 'order.contract.ts')
    await Bun.write(contract, `${await Bun.file(contract).text()}\nexport type OrderArchiveInput = { id: string }\n`)
    for (const [name, why] of refusals) {
      const before = await Bun.file(join(backend, ORDER_MODULE, 'order.contract.ts')).text()
      expect((await addUseCase(['sales/order', name], backend)).text).toStartWith(why)
      expect(await Bun.file(join(backend, ORDER_MODULE, 'order.contract.ts')).text()).toBe(before)
    }
  })

  test('run again on files with \\r\\n, changes nothing and keeps their line endings', async () => {
    const backend = await moduleProject()
    await addUseCase(['sales/order', 'ship'], backend)
    for (const file of ['order.contract.ts', 'order.module.ts', 'order.module.test.ts']) {
      await Bun.write(join(backend, ORDER_MODULE, file), (await read(backend, file)).replaceAll('\n', '\r\n'))
    }
    const again = JSON.parse((await addUseCase(['sales/order', 'ship', '--json'], backend)).text) as { files: { status: string }[] }
    expect(again.files.filter(file => file.status !== 'skipped')).toEqual([])
    await addUseCase(['sales/order', 'cancel'], backend)
    expect(await read(backend, 'order.contract.ts')).not.toMatch(/[^\r]\n/)
  })
})
