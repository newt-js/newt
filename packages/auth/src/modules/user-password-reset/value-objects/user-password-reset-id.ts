import type { Uuid }   from '@newt-js/core'
import { uuidFactory } from '@newt-js/core'

export const UserPasswordResetId = uuidFactory('UserPasswordResetId')
export type UserPasswordResetId = Uuid<'UserPasswordResetId'>
