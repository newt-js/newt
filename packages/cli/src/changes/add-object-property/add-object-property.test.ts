import { describe }                     from 'bun:test'
import { expect }                       from 'bun:test'
import { test }                         from 'bun:test'
import { mkdtempSync }                  from 'node:fs'
import { tmpdir }                       from 'node:os'
import { join }                         from 'node:path'
// --------------------------------------------------------
import type { AddObjectPropertyChange } from '../../commands/command'
import { diskFiles }                    from '../../testing/disk-files/disk-files'
import { addObjectProperty }            from './add-object-property'

const CHANGE = { action: 'add-object-property' as const, path: 'm.ts', call: 'build', argument: 1, key: 'shipped', value: 'Order_Shipped', imports: ["import { Order_Shipped } from './events/order-shipped'"] }

async function edited(content: string, change: AddObjectPropertyChange = CHANGE): Promise<string> {
  const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-property-'))
  await Bun.write(join(cwd, 'm.ts'), content)
  await addObjectProperty(change, diskFiles(cwd))
  return Bun.file(join(cwd, 'm.ts')).text()
}

describe('addObjectProperty', () => {
  test('on one line', async () => {
    expect(await edited('x = build(bus, { created: Order_Created })\n')).toBe("import { Order_Shipped } from './events/order-shipped'\n\nx = build(bus, { created: Order_Created, shipped: Order_Shipped })\n")
  })

  test('on lines of their own, with or without a last comma', async () => {
    expect(await edited('x = build(bus, {\n  created: Created,\n})\n', { ...CHANGE, imports: [] })).toBe('x = build(bus, {\n  created: Created,\n  shipped: Order_Shipped,\n})\n')
    expect(await edited('x = build(bus, {\n  created: Created\n})\n', { ...CHANGE, imports: [] })).toBe('x = build(bus, {\n  created: Created,\n  shipped: Order_Shipped,\n})\n')
  })

  test('in an empty object', async () => {
    expect(await edited('x = build(bus, {})\n', { ...CHANGE, imports: [] })).toBe('x = build(bus, { shipped: Order_Shipped })\n')
  })

  test('a new argument goes after the last one, before a last comma, on lines of its own', async () => {
    const change = { ...CHANGE, call: 'M.initialize', argument: 2, key: 'supplier', value: 'supplier', imports: [], createArgument: true }
    expect(await edited('M.initialize(base, router)\n', change)).toBe('M.initialize(base, router, {\n  supplier,\n})\n')
    expect(await edited('M.initialize(\n  base,\n  router,\n)\n', change)).toBe('M.initialize(\n  base,\n  router, {\n    supplier,\n  },\n)\n')
  })

  test('a key it has already is left alone', async () => {
    const text = 'x = build(bus, { shipped: Mine })\n'
    expect(await edited(text, { ...CHANGE, imports: [] })).toBe(text)
  })

  test("in the object a field starts as", async () => {
    const change = { action: 'add-object-property' as const, path: 'm.ts', field: 'events', key: 'shipped', value: 'new DomainEventEmitter(this.bus, Order_Shipped)', imports: [] }
    expect(await edited('class M {\n  readonly events = {\n    created: new DomainEventEmitter(this.bus, Order_Created),\n  }\n}\n', change))
      .toBe('class M {\n  readonly events = {\n    created: new DomainEventEmitter(this.bus, Order_Created),\n    shipped: new DomainEventEmitter(this.bus, Order_Shipped),\n  }\n}\n')
  })

  test('without the field, changes nothing and says what to add', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-property-'))
    await Bun.write(join(cwd, 'm.ts'), 'export const x = 1\n')
    const change = { action: 'add-object-property' as const, path: 'm.ts', field: 'events', key: 'shipped', value: 'X', imports: [] }
    expect((await addObjectProperty(change, diskFiles(cwd))).warnings).toEqual(['m.ts has no field events that starts as an object, so newt did not change it: add shipped: X to it'])
  })

  test('without the call, changes nothing and says what to add', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-property-'))
    await Bun.write(join(cwd, 'm.ts'), 'export const x = 1\n')
    expect((await addObjectProperty(CHANGE, diskFiles(cwd))).warnings).toEqual(['m.ts calls no build with an object, so newt did not change it: add shipped: Order_Shipped to it'])
  })
})
