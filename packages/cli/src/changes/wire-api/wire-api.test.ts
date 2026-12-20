import { describe }    from 'bun:test'
import { expect }      from 'bun:test'
import { test }        from 'bun:test'
import { join }        from 'node:path'
// --------------------------------------------------------
import { diskFiles }   from '../../testing/testing'
import { emptyFolder } from '../../testing/testing'
import { wireApi }     from './wire-api'

const change = (name: string, type: string) => ({
  action: 'wire-api' as const,
  path: 'shop.api.ts',
  context: 'shop',
  function: 'shopApi',
  apiType: 'ShopApi',
  name,
  type,
  imports: [`import type { ${type} } from './${name}'`],
})

async function wired(content: string | null, ...modules: [string, string][]): Promise<{ text: string, statuses: string[], warnings: string[] }> {
  const cwd = emptyFolder()
  if (content !== null) await Bun.write(join(cwd, 'shop.api.ts'), content)
  const files = diskFiles(cwd)
  const outcomes = []
  for (const [name, type] of modules) outcomes.push(await wireApi(change(name, type), files))
  return { text: await Bun.file(join(cwd, 'shop.api.ts')).text().catch(() => ''), statuses: outcomes.map(each => each.status), warnings: outcomes.flatMap(each => each.warnings) }
}

describe('wireApi', () => {
  test('makes the API with its first module, and adds the next ones', async () => {
    const { text, statuses } = await wired(null, ['order', 'Order_Module'], ['box', 'Box_Module'])
    expect(statuses).toEqual(['created', 'updated'])
    expect(text).toBe(`import type { Order_Module } from './order'
import type { Box_Module } from './box'

/** shop's API: the endpoints of each of its modules, which its router mounts and its apps call by its type. */
export function shopApi({ order, box }: {
  order: Order_Module,
  box: Box_Module,
}) {
  return [...order.api.endpoints, ...box.api.endpoints]
}

/** What shop's apps call, by its type alone: \`apiClient<ShopApi>(siteOfPage().api)\`. */
export type ShopApi = ReturnType<typeof shopApi>
`)
  })

  test('takes the modules one on each line once they pass 80 columns, and a module it has is left as it is', async () => {
    const long: [string, string][] = ['orderLine', 'customerAccount', 'priceChange', 'stockMovement'].map(name => [name, `${name}_Module`])
    const { text, statuses } = await wired(null, ...long, ['orderLine', 'orderLine_Module'])
    expect(text).toContain('export function shopApi({\n  orderLine,\n  customerAccount,\n  priceChange,\n  stockMovement,\n}: {')
    expect(statuses.at(-1)).toBe('skipped')
  })

  test('without the function, or its modules typed, changes nothing and says what to add', async () => {
    for (const content of ['export const api = []\n', 'export function shopApi(modules) {\n  return []\n}\n']) {
      const { text, warnings } = await wired(content, ['box', 'Box_Module'])
      expect(text).toBe(content)
      expect(warnings[0]).toStartWith('shop.api.ts is not as newt wrote it, so newt did not change it: add')
    }
  })
})
