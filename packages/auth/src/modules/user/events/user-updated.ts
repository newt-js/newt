import { defineEvent } from '@newt-js/core'
// --------------------------------------------------------
import { UserSchema }  from '../user.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export const User_Updated = defineEvent(
  'user.updated',
  UserSchema,
)
