/** @jsxImportSource @newt-js/html */
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
import { VisuallyHidden } from '../text/text'
import { Cell }           from './table'
import { Row }            from './table'
import { Table }          from './table'
import { TableBody }      from './table'

test('a table has its head, and a body of rows: one element, which a region can be', async () => {
  const table = String(await (
    <Table head={['Nombre', <VisuallyHidden>Acciones</VisuallyHidden>]}>
      <TableBody><Row><Cell>Ana</Cell><Cell align="end">b</Cell></Row><Row><Cell span={2}>-</Cell></Row></TableBody>
    </Table>
  ))

  expect(table).toBe('<div class="table-container"><table class="table"><thead><tr><th>Nombre</th><th><span class="ui-visually-hidden">Acciones</span></th></tr></thead>'
    + '<tbody><tr><td>Ana</td><td data-align="end">b</td></tr><tr><td colspan="2">-</td></tr></tbody></table></div>')
})

test('a table of cards says so, for a phone to paint each row as one', async () => {
  expect(String(await <Table head={['Nombre']} cards><TableBody /></Table>)).toStartWith('<div class="table-container" data-cards>')
})
