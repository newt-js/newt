import type { Criteria }    from '../criteria/criteria/criteria'
import type { ValueOf }     from '../value-objects/plain/plain'
import type { Primitive }   from '../value-objects/value-object/value-object'
import type { ValueObject } from '../value-objects/value-object/value-object'

/** The value object a field holds the value of, by its brand: an OrderId for an order's `id`. */
type ObjectOf<V> = V extends ValueOf<infer O extends ValueObject<Primitive>> ? O : never

/** A field's value, or the value object it holds the value of: `{ id: orderId }`. */
type Given<Row> = { [K in keyof Row]: Row[K] | ObjectOf<Row[K]> }

/** What a repository is asked for: criteria of its rows, with value objects where their values go. */
export type RepositoryCriteria<Row> = Criteria<Given<Row>>
