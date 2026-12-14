import { DomainEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationFields } from '../application.fields'

export class Application_Created extends DomainEvent<typeof ApplicationFields> {

  static readonly eventName = 'application.created'
  static readonly schema = ApplicationFields

}
