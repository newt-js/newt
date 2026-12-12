import { z }           from 'zod'
// --------------------------------------------------------
import { Text }        from '../text/text'
import { InvalidUuid } from './invalid-uuid/invalid-uuid'
import { uuidV7 }      from './uuid-v7/uuid-v7'

/** A UUID v7, the id an entity is given: each module's id extends it, `class OrderId extends Uuid`. */
export class Uuid extends Text {

  static override readonly rules: z.ZodType<string, string> = z.uuidv7()

  static override invalid(): InvalidUuid {
    return new InvalidUuid(this.name)
  }

  /** A new one, of the class it is called on: `OrderId.generate()`. */
  static generate<C extends new(value: string) => Uuid>(this: C): InstanceType<C> {
    return new this(uuidV7()) as InstanceType<C>
  }

}
