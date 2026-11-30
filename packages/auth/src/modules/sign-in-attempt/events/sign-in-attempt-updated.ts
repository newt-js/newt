import { defineEvent }         from '@newt-js/core'
// --------------------------------------------------------
import { SignInAttemptSchema } from '../sign-in-attempt.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export const SignInAttempt_Updated = defineEvent(
  'signInAttempt.updated',
  SignInAttemptSchema,
)
