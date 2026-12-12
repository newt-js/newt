import { DomainEvent }          from '@newt-js/core'
import { z }                    from 'zod'
// --------------------------------------------------------
import { UserEmailLinkId }      from '../attributes/user-email-link-id'
import { UserCredentialFields } from '../user-credential.fields'

/** Whose password was set, and from which link. */
const UserCredentialSetFromEmailLinkSchema = z.object({
  userId: UserCredentialFields.shape.userId,
  emailLinkId: UserEmailLinkId.schema(),
})

/** A password set from an email link: the link is spent, and the email proved the user's. */
export class UserCredential_SetFromEmailLink extends DomainEvent<typeof UserCredentialSetFromEmailLinkSchema> {

  static readonly eventName = 'userCredential.setFromEmailLink'
  static readonly schema = UserCredentialSetFromEmailLinkSchema

}
