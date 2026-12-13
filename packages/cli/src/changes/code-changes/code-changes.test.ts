import { describe }                     from 'bun:test'
import { expect }                       from 'bun:test'
import { test }                         from 'bun:test'
import { mkdtempSync }                  from 'node:fs'
import { tmpdir }                       from 'node:os'
import { join }                         from 'node:path'
// --------------------------------------------------------
import type { AddObjectPropertyChange } from '../../commands/command'
import { diskFiles }                    from '../../testing/testing'
import { folderWith }                   from '../../testing/testing'
import { virtualFiles }                 from '../virtual-files/virtual-files'
import { addClassMember }               from './code-changes'
import { addObjectProperty }            from './code-changes'
import { addReturnedItem }              from './code-changes'
import { addTypeProperty }              from './code-changes'

describe('addClassMember', () => {
  const FILE = "import { Module } from 'core'\n\nexport class Order_Module extends Module {\n  get(): number {\n    return 1\n  }\n}\n\nexport const after = 1\n"

  const CHANGE = {
    action: 'add-class-member' as const,
    path: 'order.module.ts',
    className: 'Order_Module',
    name: 'rename',
    member: '  rename(): number {\n    return 2\n  }',
    imports: ["import { UseCase } from 'core'"],
  }


  const read = (cwd: string) => Bun.file(join(cwd, 'order.module.ts')).text()

  test('adds the member at the end of the class, and its imports', async () => {
    const cwd = await folderWith('order.module.ts', FILE)
    expect(await addClassMember(CHANGE, diskFiles(cwd))).toEqual({ status: 'updated', warnings: [] })
    expect(await read(cwd)).toBe("import { Module } from 'core'\nimport { UseCase } from 'core'\n\nexport class Order_Module extends Module {\n  get(): number {\n    return 1\n  }\n\n  rename(): number {\n    return 2\n  }\n}\n\nexport const after = 1\n")
  })

  test('the second time, nothing changes', async () => {
    const cwd = await folderWith('order.module.ts', FILE)
    await addClassMember(CHANGE, diskFiles(cwd))
    expect((await addClassMember(CHANGE, diskFiles(cwd))).status).toBe('skipped')
  })

  test('a member of that name, however it is written, is the same', async () => {
    for (const written of ['#rename = 1', "'rename'() {}", "['rename'] = 1"]) {
      const cwd = await folderWith('order.module.ts', `export class Order_Module extends Module {\n  ${written}\n}\n`)
      expect((await addClassMember(CHANGE, diskFiles(cwd))).status).toBe('skipped')
    }
  })

  test('without the class, changes nothing and says what to add', async () => {
    const cwd = await folderWith('order.module.ts', 'export const x = 1\n')
    const outcome = await addClassMember(CHANGE, diskFiles(cwd))
    expect(outcome.status).toBe('skipped')
    expect(outcome.warnings).toEqual(['order.module.ts has no class Order_Module, so newt did not change it: add to it\n  rename(): number {\n    return 2\n  }\nwith\nimport { UseCase } from \'core\''])
  })

  test('a dry run writes nothing', async () => {
    const cwd = await folderWith('order.module.ts', FILE)
    expect((await addClassMember(CHANGE, virtualFiles(cwd))).status).toBe('updated')
    expect(await read(cwd)).toBe(FILE)
  })
})
describe('addObjectProperty', () => {
  const CHANGE = { action: 'add-object-property' as const, path: 'm.ts', call: 'build', argument: 1, key: 'shipped', value: 'Order_Shipped', imports: ["import { Order_Shipped } from './events/order-shipped'"] }

  async function edited(content: string, change: AddObjectPropertyChange = CHANGE): Promise<string> {
    const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-property-'))
    await Bun.write(join(cwd, 'm.ts'), content)
    await addObjectProperty(change, diskFiles(cwd))
    return Bun.file(join(cwd, 'm.ts')).text()
  }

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
    const change = { ...CHANGE, call: 'M.initialize', argument: 1, key: 'supplier', value: 'supplier', imports: [], createArgument: true }
    expect(await edited('M.initialize(base)\n', change)).toBe('M.initialize(base, {\n  supplier,\n})\n')
    expect(await edited('M.initialize(\n  base,\n)\n', change)).toBe('M.initialize(\n  base, {\n    supplier,\n  },\n)\n')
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
describe('addObjectProperty, as the object is written', () => {
  /** `code`'s object, given to a call, with the property b. */
  async function added(code: string): Promise<string> {
    const cwd = await folderWith('m.ts', code.replace('= {', '= build(x, {').replace(/}\n$/, '})\n'))
    await addObjectProperty({ action: 'add-object-property', path: 'm.ts', call: 'build', argument: 1, key: 'b', value: 'b', imports: [] }, diskFiles(cwd))
    return (await Bun.file(join(cwd, 'm.ts')).text()).replace('= build(x, {', '= {').replace(/}\)\n$/, '}\n')
  }

  test('on the line of the object, or on one of its own', async () => {
    expect(await added('const o = { a }\n')).toBe('const o = { a, b }\n')
    expect(await added('const o = {\n  a,\n}\n')).toBe('const o = {\n  a,\n  b,\n}\n')
    expect(await added('const o = {\n  a\n}\n')).toBe('const o = {\n  a,\n  b,\n}\n')
  })

  test('after the comment of the last property, which stays its own', async () => {
    expect(await added('const o = {\n  a, // why\n}\n')).toBe('const o = {\n  a, // why\n  b,\n}\n')
    expect(await added('const o = {\n  a // why\n}\n')).toBe('const o = {\n  a, // why\n  b,\n}\n')
  })

  test('before the close, when the object closes on its last line', async () => {
    expect(await added('const o = { a,\n  c }\n')).toBe('const o = { a,\n  c,\n  b }\n')
  })

  test('on lines of its own, when its line would pass 80 characters', async () => {
    const long = `const o = { ${'a'.repeat(60)}, ${'c'.repeat(10)} }\n`
    expect(await added(long)).toBe(`const o = {\n  ${'a'.repeat(60)},\n  ${'c'.repeat(10)},\n  b,\n}\n`)
  })
})

describe('addTypeProperty', () => {
  const CHANGE = { action: 'add-type-property' as const, path: 'd.ts', type: 'Deps', key: 'auth', value: 'Auth_Context', imports: [] }

  async function edited(content: string, change = CHANGE): Promise<string> {
    const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-type-'))
    await Bun.write(join(cwd, 'd.ts'), content)
    await addTypeProperty(change, diskFiles(cwd))
    return Bun.file(join(cwd, 'd.ts')).text()
  }

  test('a member on a line of its own, at the end', async () => {
    expect(await edited('export type Deps = {\n  plan: Plan_Module\n}\n')).toBe('export type Deps = {\n  plan: Plan_Module\n  auth: Auth_Context\n}\n')
    expect(await edited('export type Deps = {\n}\n')).toBe('export type Deps = {\n  auth: Auth_Context\n}\n')
  })

  test('on its line, when the type is written on one', async () => {
    expect(await edited('export type Deps = { plan: Plan_Module }\n')).toBe('export type Deps = { plan: Plan_Module, auth: Auth_Context }\n')
  })

  test('a key it has already is left alone', async () => {
    const text = 'export type Deps = {\n  auth: Auth_Context\n}\n'
    expect(await edited(text)).toBe(text)
  })

  test('without the type, changes nothing and says what to add', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-type-'))
    await Bun.write(join(cwd, 'd.ts'), 'export const x = 1\n')
    expect((await addTypeProperty(CHANGE, diskFiles(cwd))).warnings).toEqual(['d.ts has no type Deps = { … }, so newt did not change it: add auth: Auth_Context to it'])
  })
})
describe('addReturnedItem', () => {
  const CHANGE = { action: 'add-returned-item' as const, path: 'c.ts', function: 'openContexts', item: 'sales' }

  async function edited(content: string, change = CHANGE): Promise<string> {
    const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-returned-'))
    await Bun.write(join(cwd, 'c.ts'), content)
    await addReturnedItem(change, diskFiles(cwd))
    return Bun.file(join(cwd, 'c.ts')).text()
  }

  test('at the end of the list, on its line', async () => {
    expect(await edited('async function openContexts() {\n  return []\n}\n')).toBe('async function openContexts() {\n  return [sales]\n}\n')
    expect(await edited('async function openContexts() {\n  return [auth]\n}\n')).toBe('async function openContexts() {\n  return [auth, sales]\n}\n')
  })

  test('on lines of their own once it passes 80 characters', async () => {
    const long = 'async function openContexts() {\n  return [authentication, administration, notifications, subscriptions, settings]\n}\n'
    expect(await edited(long)).toBe('async function openContexts() {\n  return [\n    authentication,\n    administration,\n    notifications,\n    subscriptions,\n    settings,\n    sales,\n  ]\n}\n')
  })

  test('in a list on lines of their own, on a line of its own', async () => {
    expect(await edited('async function openContexts() {\n  return [\n    auth,\n  ]\n}\n')).toBe('async function openContexts() {\n  return [\n    auth,\n    sales,\n  ]\n}\n')
  })

  test('an item it has already is left alone', async () => {
    const text = 'async function openContexts() {\n  return [sales]\n}\n'
    expect(await edited(text)).toBe(text)
  })

  test('without the function, changes nothing and says what to add', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-returned-'))
    await Bun.write(join(cwd, 'c.ts'), 'export const x = 1\n')
    expect((await addReturnedItem(CHANGE, diskFiles(cwd))).warnings).toEqual(['c.ts has no function openContexts that returns a list, so newt did not change it: add sales to the list it returns'])
  })
})
