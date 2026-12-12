import { DomainEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationFields } from '../application.fields'

/** Any change of an application, whatever it was: who wants to know of every change listens to this one. */
export class Application_Updated extends DomainEvent<typeof ApplicationFields> {

  static readonly eventName = 'application.updated'
  static readonly schema = ApplicationFields

}
