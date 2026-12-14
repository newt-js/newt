import { DomainEvent }                   from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationClientPublicFields } from '../application-client.fields'

export class ApplicationClient_Created extends DomainEvent<typeof ApplicationClientPublicFields> {

  static readonly eventName = 'applicationClient.created'
  static readonly schema = ApplicationClientPublicFields

}
