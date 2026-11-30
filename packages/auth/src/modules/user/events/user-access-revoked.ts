import { defineEvent }             from '@newt-js/core'
// --------------------------------------------------------
import { UserAccessRevokedSchema } from '../user.schema'

export const User_AccessRevoked = defineEvent('user.accessRevoked', UserAccessRevokedSchema)
