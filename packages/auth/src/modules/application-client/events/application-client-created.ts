import { DomainEvent }                   from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationClientPublicSchema } from '../application-client.schema'

export class ApplicationClient_Created extends DomainEvent<typeof ApplicationClientPublicSchema> {

  static readonly eventName = 'applicationClient.created'
  static readonly schema = ApplicationClientPublicSchema

}
