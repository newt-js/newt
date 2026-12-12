import { DomainEvent }                   from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationClientPublicSchema } from '../application-client.schema'

export class ApplicationClient_Deleted extends DomainEvent<typeof ApplicationClientPublicSchema> {

  static readonly eventName = 'applicationClient.deleted'
  static readonly schema = ApplicationClientPublicSchema

}
