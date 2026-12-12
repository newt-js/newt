import { ReferenceNotFound } from '../../errors/reference-not-found/reference-not-found'
import { plain }             from '../../value-objects/plain/plain'
import type { ValueObject }  from '../../value-objects/value-object/value-object'

/**
 * The entity of `entities` whose id is `id`, as a use case takes it from what another module's `find` gave: or
 * `ReferenceNotFound` (`400`, `The <name> <id> does not exist`) when there is none.
 *
 * ```ts
 * const customers = await this.deps.customers.customer.find({ id: customerId.value })
 * order.changeCustomer({ customer: referenced(customers, customerId, 'customer') })
 * ```
 */
export function referenced<T extends { id: string }>(entities: readonly T[], given: string | ValueObject<string>, name: string): T {
  const id = plain(given)
  const entity = entities.find(each => each.id === id)
  if (!entity) {
    throw new ReferenceNotFound(name, id)
  }
  return entity
}
