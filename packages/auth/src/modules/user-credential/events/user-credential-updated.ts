import { defineEvent }                from '@newt-js/core'
// --------------------------------------------------------
import { UserCredentialPublicSchema } from '../user-credential.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export const UserCredential_Updated = defineEvent(
  'userCredential.updated',
  UserCredentialPublicSchema,
)
