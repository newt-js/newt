import { defineEvent }        from '@newt-js/core'
// --------------------------------------------------------
import { UserSignedUpSchema } from '../user.schema'

/** Someone new signed up to an application: it has no password yet. */
export const User_SignedUp = defineEvent(
  'user.signedUp',
  UserSignedUpSchema,
)
