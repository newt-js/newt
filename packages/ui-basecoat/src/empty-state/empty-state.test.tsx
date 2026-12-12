/** @jsxImportSource @newt-js/html */
import { expect }     from 'bun:test'
import { test }       from 'bun:test'
// --------------------------------------------------------
import { EmptyState } from './empty-state'

test('an empty state says what is not there, what to do about it and its button, under a drawing', async () => {
  const painted = String(await <EmptyState title="Nada <aquí>" description="Crea uno." action={<button>Crear</button>} />)

  expect(painted).toStartWith('<div class="ui-empty-state"><svg class="ui-empty-state-drawing"')
  expect(painted).toEndWith('</svg><p class="ui-empty-state-title">Nada &lt;aquí&gt;</p><p class="ui-empty-state-description">Crea uno.</p><button>Crear</button></div>')
  expect(String(await <EmptyState title="Nada" />)).not.toContain('description')
})
