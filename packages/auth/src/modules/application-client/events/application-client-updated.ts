import { DomainEvent }                   from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationClientPublicSchema } from '../application-client.schema'

export class ApplicationClient_Updated extends DomainEvent<typeof ApplicationClientPublicSchema> {

  static readonly eventName = 'applicationClient.updated'
  static readonly schema = ApplicationClientPublicSchema

}
