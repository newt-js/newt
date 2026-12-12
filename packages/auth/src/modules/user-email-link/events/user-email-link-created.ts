import { DomainEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { UserEmailLinkPublicSchema } from '../user-email-link.schema'

export class UserEmailLink_Created extends DomainEvent<typeof UserEmailLinkPublicSchema> {

  static readonly eventName = 'userEmailLink.created'
  static readonly schema = UserEmailLinkPublicSchema

}
