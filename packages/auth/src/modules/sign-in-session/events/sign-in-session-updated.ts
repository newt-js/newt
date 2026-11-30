import { defineEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { SignInSessionPublicSchema } from '../sign-in-session.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export const SignInSession_Updated = defineEvent(
  'signInSession.updated',
  SignInSessionPublicSchema,
)
