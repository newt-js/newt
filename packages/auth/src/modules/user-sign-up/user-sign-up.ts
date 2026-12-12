import { Entity }                    from '@newt-js/core'
import type { EntityInput }          from '@newt-js/core'
import type { Resolved }             from '@newt-js/core'
import type { z }                    from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }       from '../application'
import { UserSignUp_Created }        from './events/user-sign-up-created'
import type { UserSignUpDTO }        from './user-sign-up.schema'
import type { UserSignUpReferences } from './user-sign-up.schema'
import { UserSignUpSchema }          from './user-sign-up.schema'

export type UserSignUpRequestProps = {
  application: ApplicationDTO,
  email: string,
  name: string,
}

export class UserSignUp extends Entity<typeof UserSignUpSchema, typeof UserSignUpSchema, UserSignUpReferences> {

  private constructor(input: EntityInput<Resolved<z.input<typeof UserSignUpSchema>, UserSignUpReferences>>, isNew: boolean) {
    super(UserSignUpSchema, input, isNew)
  }

  static fromDTO(dto: UserSignUpDTO & { version: number }): UserSignUp {
    return new UserSignUp(dto, false)
  }

  static request(props: UserSignUpRequestProps): UserSignUp {
    const signUp = new UserSignUp(props, true)
    signUp.trackEvent(new UserSignUp_Created(signUp.data))
    return signUp
  }

}
