import { DomainEvent }                          from '@newt-js/core'
// --------------------------------------------------------
import { UserCredentialSetFromEmailLinkSchema } from '../user-credential.schema'

/** A password set from an email link: the link is spent, and the email proved the user's. */
export class UserCredential_SetFromEmailLink extends DomainEvent<typeof UserCredentialSetFromEmailLinkSchema> {

  static readonly eventName = 'userCredential.setFromEmailLink'
  static readonly schema = UserCredentialSetFromEmailLinkSchema

}
