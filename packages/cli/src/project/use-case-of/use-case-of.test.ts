import { expect }    from 'bun:test'
import { test }      from 'bun:test'
// --------------------------------------------------------
import { useCaseOf } from './use-case-of'

const CODE = `export class Order_Module {
  // async ship(input: { id: string }): Promise<void> removed
  async rename(input: { id: string, name: string }): Promise<Order> { return this.get(input) }
  async purge(): Promise<void> {}
  async get(id: string): Promise<OrderDTO> {}
}
`

test('reads a use case from its method, its inputs and whether it tells nothing', () => {
  expect(useCaseOf(CODE, 'Order_Module', 'rename')).toEqual({ inputs: 1, input: '{id:string,name:string}', inputName: 'input', returnsNothing: false })
  expect(useCaseOf(CODE, 'Order_Module', 'purge')).toEqual({ inputs: 0, input: null, inputName: null, returnsNothing: true })
  expect(useCaseOf(CODE, 'Order_Module', 'get')).toEqual({ inputs: 1, input: 'string', inputName: 'id', returnsNothing: false })
})

test('none in a comment, or in another class', () => {
  expect(useCaseOf(CODE, 'Order_Module', 'ship')).toBeNull()
  expect(useCaseOf(CODE, 'Other_Module', 'rename')).toBeNull()
})
