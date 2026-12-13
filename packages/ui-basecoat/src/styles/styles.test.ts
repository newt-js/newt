import { expect }   from 'bun:test'
import { test }     from 'bun:test'
// --------------------------------------------------------
import { basecoat } from './styles'

test('the kit\'s stylesheet is Basecoat\'s and its own, both there, its own giving the theme names of its own', async () => {
  const [base, own] = basecoat.styles

  expect(basecoat.styles).toHaveLength(2)
  expect(await Bun.file(base!).text()).toContain('.btn')
  const kit = await Bun.file(own!).text()
  expect(kit).toContain('--ui-color-primary: var(--color-primary)')
  expect(kit).toContain('.ui-stack')
})
