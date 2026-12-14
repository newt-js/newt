import { DomainEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationFields } from '../application.fields'

export class Application_RegistrationChanged extends DomainEvent<typeof ApplicationFields> {

  static readonly eventName = 'application.registration_changed'
  static readonly schema = ApplicationFields

}
