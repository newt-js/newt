import { DomainEvent }                   from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationClientPublicFields } from '../application-client.fields'

export class ApplicationClient_Deleted extends DomainEvent<typeof ApplicationClientPublicFields> {

  static readonly eventName = 'applicationClient.deleted'
  static readonly schema = ApplicationClientPublicFields

}
