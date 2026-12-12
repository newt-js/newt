import { DomainEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { UserEmailLinkPublicFields } from '../user-email-link.fields'

export class UserEmailLink_Created extends DomainEvent<typeof UserEmailLinkPublicFields> {

  static readonly eventName = 'userEmailLink.created'
  static readonly schema = UserEmailLinkPublicFields

}
