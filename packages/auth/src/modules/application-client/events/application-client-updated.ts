import { DomainEvent }                   from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationClientPublicFields } from '../application-client.fields'

export class ApplicationClient_Updated extends DomainEvent<typeof ApplicationClientPublicFields> {

  static readonly eventName = 'applicationClient.updated'
  static readonly schema = ApplicationClientPublicFields

}
