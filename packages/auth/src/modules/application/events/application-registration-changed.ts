import { DomainEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationSchema } from '../application.schema'

export class Application_RegistrationChanged extends DomainEvent<typeof ApplicationSchema> {

  static readonly eventName = 'application.registration_changed'
  static readonly schema = ApplicationSchema

}
