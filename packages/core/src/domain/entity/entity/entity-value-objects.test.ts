import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { z }                from 'zod'
// --------------------------------------------------------
import { Day }              from '../../value-objects/day/day'
import type { DTO }         from '../../value-objects/plain/plain'
import { plain }            from '../../value-objects/plain/plain'
import { Uuid }             from '../../value-objects/uuid/uuid'
import type { EntityInput } from '../entity-input'
import { forRepository }    from '../for-repository/for-repository'
import { Entity }           from './entity'

class OrderId extends Uuid {
  declare private readonly isOrderId: true
}

class OrderDate extends Day {
  declare private readonly isOrderDate: true

  isLate(today: Day): boolean {
    return this.isBefore(today)
  }
}

const OrderSchema = z.object({
  id: OrderId.schema(),
  date: OrderDate.schema(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

type OrderDTO = DTO<typeof OrderSchema>

class Order extends Entity<typeof OrderSchema> {
  private constructor(input: EntityInput<z.input<typeof OrderSchema>>, isNew: boolean) {
    super(OrderSchema, input, isNew)
  }

  static create(date: OrderDate): Order {
    return new Order({ date }, true)
  }

  static fromDTO(dto: OrderDTO & { version: number }): Order {
    return new Order(dto, false)
  }

  get date(): OrderDate {
    return this.data.date
  }

  postpone(days: number): void {
    this.change({ date: this.data.date.addDays(days) })
  }
}

describe('an entity with value objects', () => {
  test('holds the objects, and its row and DTO their values', () => {
    const order = Order.create(new OrderDate('2026-12-30'))

    expect(order.date).toBeInstanceOf(OrderDate)
    expect(order.date.isLate(new Day('2026-12-31'))).toBe(true)
    expect(order.toDTO().date as string).toBe('2026-12-30')
    expect(order[forRepository].storedFields().date as string).toBe('2026-12-30')
    expect(typeof order.id).toBe('string')
  })

  test('is read back from its row with the objects made again', () => {
    const id = OrderId.generate()
    const order = Order.fromDTO({ ...plain({ id, date: new OrderDate('2026-12-30') }), createdAt: '', updatedAt: '', version: 1 })

    expect(order.date).toEqual(new OrderDate('2026-12-30'))
    expect(order.toDTO().id as string).toBe(id.value)
  })

  test('changes with an object, and its changes are values', () => {
    const order = Order.fromDTO({ ...plain({ id: OrderId.generate(), date: new OrderDate('2026-12-30') }), createdAt: '', updatedAt: '', version: 1 })

    order.postpone(2)

    expect(order.date).toEqual(new OrderDate('2027-01-01'))
    expect(order.getChanges() as object).toEqual({ date: '2027-01-01' })
  })
})
