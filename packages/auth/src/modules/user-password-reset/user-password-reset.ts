import { Entity }                           from '@newt-js/core'
import type { EntityInput }                 from '@newt-js/core'
import type { Resolved }                    from '@newt-js/core'
import type { z }                           from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }              from '../application'
import { UserPasswordReset_Created }        from './events/user-password-reset-created'
import type { UserPasswordResetDTO }        from './user-password-reset.schema'
import type { UserPasswordResetReferences } from './user-password-reset.schema'
import { UserPasswordResetSchema }          from './user-password-reset.schema'

export class UserPasswordReset extends Entity<typeof UserPasswordResetSchema, typeof UserPasswordResetSchema, UserPasswordResetReferences> {

  private constructor(input: EntityInput<Resolved<z.input<typeof UserPasswordResetSchema>, UserPasswordResetReferences>>, isNew: boolean) {
    super(UserPasswordResetSchema, input, isNew)
  }

  static fromDTO(dto: UserPasswordResetDTO & { version: number }): UserPasswordReset {
    return new UserPasswordReset(dto, false)
  }

  static create(props: {
    application: ApplicationDTO,
    email: string,
  }): UserPasswordReset {
    const reset = new UserPasswordReset(props, true)
    reset.trackEvent(new UserPasswordReset_Created(reset.data))
    return reset
  }

}
