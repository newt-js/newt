import type { DTO }                     from '@newt-js/core'
import { Repository }                   from '@newt-js/core'
import type { ResolvedRow }             from '@newt-js/core'
import type { ContextBase }             from '@newt-js/core/application'
// --------------------------------------------------------
import { UserPasswordReset }            from './user-password-reset'
import type { UserPasswordReset_Deps }  from './user-password-reset.deps'
import type { UserPasswordResetSchema } from './user-password-reset.schema'

type UserPasswordResetFields = DTO<typeof UserPasswordResetSchema>

export type UserPasswordResetRow = UserPasswordResetFields & { version: number }

export class UserPasswordReset_Repository extends Repository<UserPasswordReset, UserPasswordResetRow> {

  constructor(base: ContextBase, { application }: UserPasswordReset_Deps) {
    const records = base.database.records<UserPasswordResetRow>('user_password_reset')
    super(base, records, {
      scope: 'none',
      references: {
        applicationId: ids => application.find({
          field: 'id',
          op: 'in',
          value: ids,
        }),
      },
    })
  }

  protected toEntity(row: ResolvedRow<UserPasswordResetRow, UserPasswordReset>): UserPasswordReset {
    return UserPasswordReset.fromDTO(row)
  }

}
