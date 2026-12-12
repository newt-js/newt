import { Entity }                    from '@newt-js/core'
import type { EntityInput }          from '@newt-js/core'
import type { Resolved }             from '@newt-js/core'
import type { z }                    from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }       from '../application'
import { UserSignUp_Created }        from './events/user-sign-up-created'
import type { UserSignUpDTO }        from './user-sign-up.contract'
import type { UserSignUpReferences } from './user-sign-up.contract'
import { UserSignUpFields }          from './user-sign-up.fields'

export class UserSignUp extends Entity<typeof UserSignUpFields, typeof UserSignUpFields, UserSignUpReferences> {

  private constructor(input: EntityInput<Resolved<z.input<typeof UserSignUpFields>, UserSignUpReferences>>, isNew: boolean) {
    super(UserSignUpFields, input, isNew)
  }

  static fromDTO(dto: UserSignUpDTO & { version: number }): UserSignUp {
    return new UserSignUp(dto, false)
  }

  static request(props: {
    application: ApplicationDTO,
    email: string,
    name: string,
  }): UserSignUp {
    const signUp = new UserSignUp(props, true)
    signUp.trackEvent(new UserSignUp_Created(signUp.data))
    return signUp
  }

}
