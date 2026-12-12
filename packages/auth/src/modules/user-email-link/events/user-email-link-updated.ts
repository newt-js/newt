import { DomainEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { UserEmailLinkPublicSchema } from '../user-email-link.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class UserEmailLink_Updated extends DomainEvent<typeof UserEmailLinkPublicSchema> {

  static readonly eventName = 'userEmailLink.updated'
  static readonly schema = UserEmailLinkPublicSchema

}
