import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { join }             from 'node:path'
// --------------------------------------------------------
import { runCommand }       from '../../run/run-command/run-command'
import { checkGenerated }   from '../../testing/check-generated/check-generated'
import { ORDER_MODULE }     from '../../testing/module-project/module-project'
import { moduleProject }    from '../../testing/module-project/module-project'
import { ADD_DEPS }         from '../add-deps/add-deps'
import { ADD_MODULE }       from '../add-module/add-module'
import { ADD_VALUE_OBJECT } from './add-value-object'

const addValueObject = (args: string[], cwd: string) => runCommand(ADD_VALUE_OBJECT, args, { cwd, ask: null })

describe('newt add value-object', () => {
  test('a value object, its error and its test of a good value and a bad one, whose lint, types and tests pass', async () => {
    const backend = await moduleProject()
    expect((await addValueObject(['sales/order', 'shipping-code'], backend)).code).toBe(0)
    expect(await Bun.file(join(backend, ORDER_MODULE, 'value-objects/shipping-code.ts')).text()).toContain("export class ShippingCode extends Text {\n\n  declare private readonly isShippingCode: true\n\n  static override readonly rules = z.string().trim().min(1).max(100)\n")
    expect(await Bun.file(join(backend, ORDER_MODULE, 'errors/invalid-shipping-code.ts')).text()).toContain("readonly code = 'order.invalid_shipping_code'")
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('one of the longest name keeps its lines to 80, and its lint, types and tests pass', async () => {
    const backend = await moduleProject()
    expect((await addValueObject(['sales/order', 'customer-account-statement-line'], backend)).code).toBe(0)
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test("the id of another module's entity, a class of its own, whose value that module's use cases take", async () => {
    const backend = await moduleProject()
    await runCommand(ADD_MODULE, ['sales/customer'], { cwd: backend, ask: null })
    await runCommand(ADD_DEPS, ['sales/order', 'customer'], { cwd: backend, ask: null })
    const output = await addValueObject(['sales/order', 'customer-id'], backend)
    expect(output.text).toBe(`  created  ${ORDER_MODULE}/value-objects/customer-id.ts\n\nNext steps:\n  keep it in the module's schema, CustomerId.schema(), and give its value, .value, to the use cases of customer`)
    expect(await Bun.file(join(backend, ORDER_MODULE, 'value-objects/customer-id.ts')).text()).toContain("export class CustomerId extends Uuid {\n\n  declare private readonly isCustomerId: true\n\n}")
    await Bun.write(join(backend, ORDER_MODULE, 'customer-id.test.ts'), `import { expect }               from 'bun:test'
import { test }                 from 'bun:test'
// --------------------------------------------------------
import type { Customer_Module } from '../customer'
import { CustomerId }           from './value-objects/customer-id'

test("customer's use cases take the value of the id order keeps", () => {
  const read = (customers: Customer_Module) =>
    customers.get(CustomerId.generate().value)
  expect(read).toBeFunction()
})
`)
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('says where to put its rules and how to use it', async () => {
    const output = await addValueObject(['sales/order', 'sku', '--dry-run'], await moduleProject())
    expect(output.text).toEndWith([
      'Next steps:',
      '  give it its rules, z.string().trim().min(1).max(100) in sku.ts, and its logic, as methods',
      "  use it in the module's schema, Sku.schema(), and where a value comes in, new Sku(text)",
    ].join('\n'))
  })

  test('refuses the id of its module, and a name one of its files has already', async () => {
    const backend = await moduleProject()
    expect((await addValueObject(['sales/order', 'order-id'], backend)).text).toBe('OrderId is there already: every module has its id')
    await Bun.write(join(backend, ORDER_MODULE, 'errors/invalid-email.ts'), 'export class Mine {}\n')
    expect((await addValueObject(['sales/order', 'email'], backend)).text).toStartWith(`${ORDER_MODULE}/errors/invalid-email.ts is there already`)
    expect(await Bun.file(join(backend, ORDER_MODULE, 'value-objects/email.ts')).exists()).toBe(false)
  })
})
