import { defineEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { UserEmailLinkPublicSchema } from '../user-email-link.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export const UserEmailLink_Updated = defineEvent(
  'userEmailLink.updated',
  UserEmailLinkPublicSchema,
)
