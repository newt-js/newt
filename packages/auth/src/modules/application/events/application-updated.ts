import { DomainEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationSchema } from '../application.schema'

/** Any change of an application, whatever it was: who wants to know of every change listens to this one. */
export class Application_Updated extends DomainEvent<typeof ApplicationSchema> {

  static readonly eventName = 'application.updated'
  static readonly schema = ApplicationSchema

}
