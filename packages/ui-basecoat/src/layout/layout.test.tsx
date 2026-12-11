/** @jsxImportSource @newt-js/html */
import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { Grid }   from './layout'
import { Inline } from './layout'
import { Page }   from './layout'
import { Stack }  from './layout'

const html = async (painted: unknown) => String(await painted)

test('Stack, Inline and Grid put their children by their props, with a gap of the kit\'s steps', async () => {
  expect(await html(<Stack>a</Stack>)).toBe('<div class="ui-stack" data-gap="4">a</div>')
  expect(await html(<Inline gap={4} justify="between" grow="first" wrap>a</Inline>)).toBe('<div class="ui-inline" data-gap="4" data-justify="between" data-wrap data-grow="first">a</div>')
  expect(await html(<Grid columns={2}>a</Grid>)).toBe('<div class="ui-grid" data-columns="2" data-gap="4">a</div>')
})

test('a component passes Datastar\'s and ARIA\'s attributes on to its element, and nothing else', async () => {
  const props = { 'data-show': '$open', 'aria-live': 'polite', 'class': 'mine', 'style': 'color: red' } as Record<string, unknown>

  expect(await html(<Stack {...props}>a</Stack>)).toBe('<div class="ui-stack" data-gap="4" data-show="$open" aria-live="polite">a</div>')
})

test('a Page centers what it holds, as wide as its width', async () => {
  expect(await html(<Page width="sm">a</Page>)).toBe('<main class="ui-page" data-width="sm">a</main>')
})
