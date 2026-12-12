import { DomainEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { UserEmailLinkPublicFields } from '../user-email-link.fields'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class UserEmailLink_Updated extends DomainEvent<typeof UserEmailLinkPublicFields> {

  static readonly eventName = 'userEmailLink.updated'
  static readonly schema = UserEmailLinkPublicFields

}
