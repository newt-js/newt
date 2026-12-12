import { DomainEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationSchema } from '../application.schema'

export class Application_Created extends DomainEvent<typeof ApplicationSchema> {

  static readonly eventName = 'application.created'
  static readonly schema = ApplicationSchema

}
