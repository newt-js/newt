import { ORDER }              from '../../testing/testing'
import { asRule }             from '../../testing/testing'
import { tester }             from '../../testing/testing'
import { entityMethodParams } from './entity-method-params'

const ENTITY = `${ORDER}/order.ts`
const entityClass = (body: string) => `export class Order extends Entity<typeof OrderSchema> {\n${body}\n}`

tester.run('entity-method-params', asRule(entityMethodParams), {
  valid: [
    { code: entityClass('private constructor(input: EntityInput<OrderDTO>, isNew: boolean) { super(OrderSchema, input, isNew) }\nstatic fromDTO(dto: OrderDTO & { version: number }) {}'), filename: ENTITY },
    { code: entityClass('static place(input: {\n  total: number,\n  customer: CustomerDTO,\n}) {}\ncancel(input: { reason: string }) {}\nrename(reason: string, at: Date) {}\nprivate apply(dto: OrderDTO) {}'), filename: ENTITY },
    // Not the entity's file: a module, a value object.
    { code: entityClass('static place(input: OrderDTO) {}'), filename: `${ORDER}/order.module.ts` },
    { code: entityClass('static place(input: OrderDTO) {}'), filename: `${ORDER}/value-objects/order-total.ts` },
  ],
  invalid: [
    { code: entityClass('static place(input: OrderPlaceDTO) {}'), filename: ENTITY, errors: [{ messageId: 'dto', data: { method: 'place', entity: 'Order', name: 'OrderPlaceDTO' } }] },
    { code: entityClass("static place(input: Pick<OrderDTO, 'total'>) {}"), filename: ENTITY, errors: [{ messageId: 'dto' }] },
    { code: entityClass('static place(input: OrderPlaceProps) {}'), filename: ENTITY, errors: [{ messageId: 'props', data: { method: 'place', entity: 'Order', name: 'OrderPlaceProps' } }] },
    { code: entityClass('static place(input: OrderPlaceProps & { id: OrderId }) {}'), filename: ENTITY, errors: [{ messageId: 'props' }] },
    { code: entityClass('cancel(change: OrderCancelDTO) {}'), filename: ENTITY, errors: [{ messageId: 'dto' }] },
    { code: 'export class PriceChange extends Entity<typeof PriceChangeSchema> {\nrecord(input: PriceChangeRecordDTO) {}\n}', filename: '/repo/src/contexts/ws/modules/price-change/price-change.ts', errors: [{ messageId: 'dto', data: { method: 'record', entity: 'PriceChange', name: 'PriceChangeRecordDTO' } }] },
    {
      code: entityClass('  static place(input: { total: number, customer: CustomerDTO }): Order {}'),
      filename: ENTITY,
      errors: [{ messageId: 'lines', data: { method: 'place', entity: 'Order' } }],
      output: entityClass('  static place(input: {\n    total: number,\n    customer: CustomerDTO,\n  }): Order {}'),
    },
    {
      code: entityClass('  update({ name }: { name?: string;\n    archived?: boolean }): void {}'),
      filename: ENTITY,
      errors: [{ messageId: 'lines' }],
      output: entityClass('  update({ name }: {\n    name?: string,\n    archived?: boolean,\n  }): void {}'),
    },
  ],
})
