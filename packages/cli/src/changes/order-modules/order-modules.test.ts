import { expect }       from 'bun:test'
import { test }         from 'bun:test'
import { mkdtempSync }  from 'node:fs'
import { tmpdir }       from 'node:os'
import { join }         from 'node:path'
// --------------------------------------------------------
import { diskFiles }    from '../../testing/disk-files/disk-files'
import { orderModules } from './order-modules'

async function ordered(content: string): Promise<string> {
  const cwd = mkdtempSync(join(tmpdir(), 'newt-cli-order-'))
  await Bun.write(join(cwd, 'm.ts'), content)
  await orderModules('m.ts', diskFiles(cwd))
  return Bun.file(join(cwd, 'm.ts')).text()
}

test('each module after the ones it uses, each with the comments above it', async () => {
  const text = 'export function shopModules(base) {\n  // the order\n  const order = Order_Module.initialize(base, { invoice })\n  // the invoice\n  const invoice = Invoice_Module.initialize(base)\n  return { order, invoice }\n}\n'
  expect(await ordered(text)).toBe('export function shopModules(base) {\n  // the invoice\n  const invoice = Invoice_Module.initialize(base)\n  // the order\n  const order = Order_Module.initialize(base, { invoice })\n  return { order, invoice }\n}\n')
})

test('in order already, nothing changes', async () => {
  const text = 'export function shopModules(base) {\n  const invoice = Invoice_Module.initialize(base)\n  const order = Order_Module.initialize(base, { invoice })\n  return { order, invoice }\n}\n'
  expect(await ordered(text)).toBe(text)
})

test('each module after the ones it uses, and one given another context is not held by it', async () => {
  const text = 'class Sales_Context {\n  static initialize(base, uses) {\n    const campaign = Campaign_Module.initialize(base, { contact, auth: uses.auth })\n    const contact = Contact_Module.initialize(base)\n    return new Sales_Context(base, { campaign, contact })\n  }\n}\n'
  expect(await ordered(text)).toBe('class Sales_Context {\n  static initialize(base, uses) {\n    const contact = Contact_Module.initialize(base)\n    const campaign = Campaign_Module.initialize(base, { contact, auth: uses.auth })\n    return new Sales_Context(base, { campaign, contact })\n  }\n}\n')
  const given = 'class Sales_Context {\n  static initialize(base, uses) {\n    const campaign = Campaign_Module.initialize(base, { auth: uses.auth })\n    const template = Template_Module.initialize(base)\n    return new Sales_Context(base, { campaign, template })\n  }\n}\n'
  expect(await ordered(given)).toBe(given)
})

test('each context after the ones it is opened with', async () => {
  const text = 'async function openContexts(platform, place) {\n  const panel = await Panel_Context.open(platform, place, {\n    auth,\n  })\n  const auth = await Auth_Context.open(platform, place)\n  return [auth, panel]\n}\n'
  expect(await ordered(text)).toBe('async function openContexts(platform, place) {\n  const auth = await Auth_Context.open(platform, place)\n  const panel = await Panel_Context.open(platform, place, {\n    auth,\n  })\n  return [auth, panel]\n}\n')
})
