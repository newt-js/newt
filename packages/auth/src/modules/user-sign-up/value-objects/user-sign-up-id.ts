import type { Uuid }   from '@newt-js/core'
import { uuidFactory } from '@newt-js/core'

export const UserSignUpId = uuidFactory('UserSignUpId')
export type UserSignUpId = Uuid<'UserSignUpId'>
