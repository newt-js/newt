import { z }               from 'zod'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import { Text }            from '../text/text'
import { uuidV7 }          from './uuid-v7/uuid-v7'

export class InvalidUuid extends ValidationError<{ type: string }> {
  readonly code = 'invalid_uuid'
  constructor(type: string) {
    super(`That is not a valid ${type}`, { type })
  }
}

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
